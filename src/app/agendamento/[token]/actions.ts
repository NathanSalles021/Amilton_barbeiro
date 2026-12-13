"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { friendlyError } from "@/lib/errors";
import type { ActionResult } from "@/lib/types";

const Token = z.string().uuid();

export async function acceptSuggestionAction(token: string): Promise<ActionResult> {
  if (!Token.safeParse(token).success) return { ok: false, error: "Link inválido." };
  const { error } = await createPublicClient()!.rpc("accept_suggestion", { p_token: token });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath(`/agendamento/${token}`);
  return { ok: true, message: "Novo horário enviado para aprovação." };
}

export async function cancelBookingAction(token: string): Promise<ActionResult> {
  if (!Token.safeParse(token).success) return { ok: false, error: "Link inválido." };
  const { error } = await createPublicClient()!.rpc("cancel_booking_by_token", { p_token: token });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath(`/agendamento/${token}`);
  return { ok: true, message: "Agendamento cancelado." };
}

const ALLOWED = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" } as const;

export async function uploadReceiptAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const token = String(fd.get("token") ?? "");
  const file = fd.get("file");
  if (!Token.safeParse(token).success) return { ok: false, error: "Link inválido." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Selecione o arquivo do comprovante." };
  if (file.size > 5 * 1024 * 1024) return { ok: false, error: "Arquivo muito grande (máx. 5 MB)." };
  const ext = ALLOWED[file.type as keyof typeof ALLOWED];
  if (!ext) return { ok: false, error: "Envie uma imagem (JPG, PNG, WEBP) ou PDF." };

  try {
    const admin = createAdminClient();
    // Confere o pedido antes de gravar qualquer arquivo
    const { data: booking } = await admin.rpc("get_booking_by_token", { p_token: token });
    if (!booking || booking.payment_method !== "pix") return { ok: false, error: friendlyError("INVALID_STATE") };
    const path = `${token}/${crypto.randomUUID()}.${ext}`;
    const up = await admin.storage.from("receipts").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) throw up.error;
    const { error } = await admin.rpc("register_pix_receipt", { p_token: token, p_path: path, p_mime: file.type });
    if (error) {
      await admin.storage.from("receipts").remove([path]);
      return { ok: false, error: friendlyError(error) };
    }
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
  revalidatePath(`/agendamento/${token}`);
  return { ok: true, message: "Comprovante enviado! A barbearia vai conferir o pagamento." };
}
