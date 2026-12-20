"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { checkLimit } from "@/lib/security/rate-limit";
import { TURNSTILE_FIELD, verifyTurnstile } from "@/lib/security/turnstile";
import type { ActionResult } from "@/lib/types";
import { adminAccessMode } from "@/lib/security/admin-access";

export async function signIn(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = z.object({ email: z.string().email().max(254), password: z.string().min(6).max(200) })
    .safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (adminAccessMode() === "locked") return { ok: false, error: "O painel está bloqueado neste ambiente." };
  if (!parsed.success) return { ok: false, error: "Informe e-mail e senha válidos." };
  // Limites contra adivinhação de senha: por e-mail+IP e por IP
  const limited = (await checkLimit("loginIp")) ?? (await checkLimit("login", parsed.data.email));
  if (limited) return { ok: false, error: limited };
  const captchaError = await verifyTurnstile(fd.get(TURNSTILE_FIELD));
  if (captchaError) return { ok: false, error: captchaError };

  const sb = await createClient();
  const { data, error } = await sb.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { ok: false, error: "E-mail ou senha incorretos." };
  const { data: profile } = await sb.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
  if (!profile?.active) {
    await sb.auth.signOut();
    return { ok: false, error: "Seu acesso ao painel não está ativo. Fale com o proprietário." };
  }
  const next = String(fd.get("next") ?? "");
  redirect(/^\/admin(\/[\w\-/]*)?$/.test(next) ? next : "/admin");
}

export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect(adminAccessMode() === "dev-open" ? "/admin/login?saiu=1" : "/admin/login");
}

export async function requestPasswordReset(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const email = String(fd.get("email") ?? "").trim();
  if (!z.string().email().max(254).safeParse(email).success) return { ok: false, error: "Informe um e-mail válido." };
  const limited = await checkLimit("passwordReset");
  if (limited) return { ok: false, error: limited };
  const captchaError = await verifyTurnstile(fd.get(TURNSTILE_FIELD));
  if (captchaError) return { ok: false, error: captchaError };
  const sb = await createClient();
  await sb.auth.resetPasswordForEmail(email, { redirectTo: `${env.siteUrl}/auth/callback?next=/admin/nova-senha` });
  return { ok: true, message: "Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha." };
}
