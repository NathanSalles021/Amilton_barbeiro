"use server";
import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkLimit } from "@/lib/security/rate-limit";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { hasSupabaseEnv } from "@/lib/env";
import { friendlyError } from "@/lib/errors";
import type { ActionResult } from "@/lib/types";
import { dispatchQueued } from "@/lib/notifications/dispatch";

const uuid = z.string().uuid();

export async function fetchSlots(serviceId: string, date: string, barberId: string | null):
  Promise<ActionResult<{ barber_id: string; starts_at: string }[]>> {
  const parsed = z.object({ serviceId: uuid, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), barberId: uuid.nullable() })
    .safeParse({ serviceId, date, barberId });
  if (!parsed.success) return { ok: false, error: "Dados inválidos." };
  const limited = await checkLimit("slots");
  if (limited) return { ok: false, error: limited };
  const sb = createPublicClient();
  if (!sb) return { ok: false, error: friendlyError("SUPABASE_NOT_CONFIGURED") };
  const { data, error } = await sb.rpc("get_available_slots", { p_service: serviceId, p_date: date, p_barber: barberId });
  if (error) return { ok: false, error: friendlyError(error) };
  return { ok: true, data: data ?? [] };
}

const RequestSchema = z.object({
  serviceId: uuid,
  barberId: uuid.nullable(),
  startsAt: z.string().datetime({ offset: true }),
  name: z.string().trim().min(3, "Informe seu nome completo.").max(100),
  phone: z.string().trim().refine((v) => /^\d{10,11}$/.test(v.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "")), "Informe um celular válido com DDD."),
  paymentMethod: z.enum(["pix", "cash", "debit_card", "credit_card", "pix_in_person"]),
  notes: z.string().trim().max(500).optional(),
  previousToken: uuid.optional(),
  coupon: z.string().trim().max(30).optional(),
  captcha: z.string().max(2048).optional(),
});

export type CouponPreview = { code: string; description: string | null; original_cents: number; discount_cents: number; final_cents: number };

export async function previewCoupon(code: string, serviceId: string): Promise<ActionResult<CouponPreview>> {
  const parsed = z.object({ code: z.string().trim().min(3, "Informe o código do cupom.").max(30), serviceId: uuid })
    .safeParse({ code, serviceId });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Cupom inválido." };
  if (!hasSupabaseEnv()) return { ok: false, error: friendlyError("SUPABASE_NOT_CONFIGURED") };
  // Limite contra tentativas de adivinhar códigos de cupom
  const limited = await checkLimit("coupon");
  if (limited) return { ok: false, error: limited };
  try {
    // Só o servidor consulta cupons (a função não é chamável com a chave pública)
    const { data, error } = await createAdminClient().rpc("preview_coupon", { p_code: parsed.data.code, p_service: serviceId });
    if (error) return { ok: false, error: friendlyError(error) };
    return { ok: true, data: data as CouponPreview };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
}

export async function submitRequest(input: z.input<typeof RequestSchema>): Promise<ActionResult<{ token: string }>> {
  const parsed = RequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const v = parsed.data;
  if (!hasSupabaseEnv()) return { ok: false, error: friendlyError("SUPABASE_NOT_CONFIGURED") };
  const limited = await checkLimit("booking");
  if (limited) return { ok: false, error: limited };
  const captchaError = await verifyTurnstile(v.captcha);
  if (captchaError) return { ok: false, error: captchaError };

  // Se o cliente estiver logado, o pedido fica vinculado à conta dele
  const { data: { user } } = await (await createClient()).auth.getUser();
  let admin;
  try { admin = createAdminClient(); } catch (e) { return { ok: false, error: friendlyError(e) }; }
  // O pedido é feito só pelo servidor (chave secreta), depois do limite e do captcha
  const { data, error } = await admin.rpc("request_appointment_server", {
    p_customer_user: user?.id ?? null,
    p_service: v.serviceId, p_barber: v.barberId, p_starts_at: v.startsAt, p_name: v.name, p_phone: v.phone,
    p_payment_method: v.paymentMethod, p_notes: v.notes || null, p_previous_token: v.previousToken ?? null,
    p_coupon: v.coupon || null,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  try { await dispatchQueued(undefined, 10); } catch (e) { console.error("[notificações]", e); }
  return { ok: true, data: { token: (data as { token: string }).token } };
}
