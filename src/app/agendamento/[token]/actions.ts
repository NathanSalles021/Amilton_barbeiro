"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { friendlyError } from "@/lib/errors";
import { checkLimit } from "@/lib/security/rate-limit";
import { sniffFileType } from "@/lib/security/file-type";
import type { ActionResult } from "@/lib/types";

const Token = z.string().uuid();

export async function acceptSuggestionAction(token: string): Promise<ActionResult> {
  if (!Token.safeParse(token).success) return { ok: false, error: "Link inválido." };
  const limited = await checkLimit("bookingLink");
  if (limited) return { ok: false, error: limited };
  const { error } = await createPublicClient()!.rpc("accept_suggestion", { p_token: token });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath(`/agendamento/${token}`);
  return { ok: true, message: "Novo horário enviado para aprovação." };
}

export async function cancelBookingAction(token: string): Promise<ActionResult> {
  if (!Token.safeParse(token).success) return { ok: false, error: "Link inválido." };
  const limited = await checkLimit("bookingLink");
  if (limited) return { ok: false, error: limited };
  const { error } = await createPublicClient()!.rpc("cancel_booking_by_token", { p_token: token });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath(`/agendamento/${token}`);
  return { ok: true, message: "Agendamento cancelado." };
}

/** Comprovante PIX: só imagem (JPG, PNG, WEBP) ou PDF, até 5 MB, gravado no bucket privado "receipts". */
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const ALLOWED = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" } as const;

export async function uploadReceiptAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const token = String(fd.get("token") ?? "");
  const file = fd.get("file");
  if (!Token.safeParse(token).success) return { ok: false, error: "Link inválido." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Selecione o arquivo do comprovante." };
  if (file.size > MAX_RECEIPT_BYTES) return { ok: false, error: "Arquivo muito grande (máx. 5 MB)." };
  const limited = await checkLimit("receipt");
  if (limited) return { ok: false, error: limited };
  // Tipo real pelo conteúdo do arquivo (o tipo informado pelo navegador pode ser falsificado)
  const real = await sniffFileType(file);
  const ext = real ? ALLOWED[real as keyof typeof ALLOWED] : undefined;
  if (!real || !ext) return { ok: false, error: "Envie uma imagem (JPG, PNG, WEBP) ou PDF." };

  try {
    const admin = createAdminClient();
    // Confere o pedido antes de gravar qualquer arquivo
    const { data: booking } = await admin.rpc("get_booking_by_token", { p_token: token });
    if (!booking || booking.payment_method !== "pix") return { ok: false, error: friendlyError("INVALID_STATE") };
    // Nome gerado pelo servidor (nunca o nome enviado pelo cliente)
    const path = `${token}/${crypto.randomUUID()}.${ext}`;
    const up = await admin.storage.from("receipts").upload(path, file, { contentType: real, upsert: false });
    if (up.error) throw up.error;
    const { error } = await admin.rpc("register_pix_receipt", { p_token: token, p_path: path, p_mime: real });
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
