"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

export async function updatePassword(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { ok: false, error: "A senha precisa ter pelo menos 8 caracteres." };
  const sb = await createClient();
  const { error } = await sb.auth.updateUser({ password });
  if (error) return { ok: false, error: "Link expirado ou inválido. Solicite um novo." };
  redirect("/admin");
}
