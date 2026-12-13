"use server";
import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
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
});

export type CouponPreview = { code: string; description: string | null; original_cents: number; discount_cents: number; final_cents: number };

export async function previewCoupon(code: string, serviceId: string): Promise<ActionResult<CouponPreview>> {
  const parsed = z.object({ code: z.string().trim().min(3, "Informe o código do cupom.").max(30), serviceId: uuid })
    .safeParse({ code, serviceId });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Cupom inválido." };
  const sb = createPublicClient();
  if (!sb) return { ok: false, error: friendlyError("SUPABASE_NOT_CONFIGURED") };
  const { data, error } = await sb.rpc("preview_coupon", { p_code: parsed.data.code, p_service: serviceId });
  if (error) return { ok: false, error: friendlyError(error) };
  return { ok: true, data: data as CouponPreview };
}

export async function submitRequest(input: z.input<typeof RequestSchema>): Promise<ActionResult<{ token: string }>> {
  const parsed = RequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const v = parsed.data;
  if (!hasSupabaseEnv()) return { ok: false, error: friendlyError("SUPABASE_NOT_CONFIGURED") };
  // Cliente com a sessão (se o cliente estiver logado, o pedido fica vinculado à conta dele)
  const sb = await createClient();
  const { data, error } = await sb.rpc("request_appointment", {
    p_service: v.serviceId, p_barber: v.barberId, p_starts_at: v.startsAt, p_name: v.name, p_phone: v.phone,
    p_payment_method: v.paymentMethod, p_notes: v.notes || null, p_previous_token: v.previousToken ?? null,
    p_coupon: v.coupon || null,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  try { await dispatchQueued(undefined, 10); } catch (e) { console.error("[notificações]", e); }
  return { ok: true, data: { token: (data as { token: string }).token } };
}
