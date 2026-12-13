"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env, hasSupabaseEnv } from "@/lib/env";
import { isDemoMode } from "@/lib/demo/mode";
import type { ActionResult } from "@/lib/types";

/** Envia um link de acesso por e-mail (sem senha). */
export async function sendLoginLink(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const email = String(fd.get("email") ?? "").trim();
  if (!z.string().email().safeParse(email).success) return { ok: false, error: "Informe um e-mail válido." };
  if (!hasSupabaseEnv()) return { ok: false, error: "O sistema ainda não foi configurado (Supabase)." };
  const sb = await createClient();
  if (isDemoMode()) {
    // Demonstração: sem envio de e-mail, entra direto
    const { error } = await sb.auth.signInWithOtp({ email });
    if (error) return { ok: false, error: "Não foi possível entrar agora." };
    redirect("/minha-conta");
  }
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${env.siteUrl}/auth/callback?next=/minha-conta`, shouldCreateUser: true },
  });
  if (error) {
    console.error("[minha-conta]", error.message);
    return { ok: false, error: "Não foi possível enviar o link agora. Tente novamente em alguns minutos." };
  }
  return { ok: true, message: "Enviamos um link de acesso para o seu e-mail. Abra-o neste aparelho." };
}

export async function customerSignOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/minha-conta");
}
