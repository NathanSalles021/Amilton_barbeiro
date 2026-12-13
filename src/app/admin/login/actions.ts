"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

export async function signIn(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(6) })
    .safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { ok: false, error: "Informe e-mail e senha válidos." };
  const sb = await createClient();
  const { data, error } = await sb.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { ok: false, error: "E-mail ou senha incorretos." };
  const { data: profile } = await sb.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
  if (!profile?.active) {
    await sb.auth.signOut();
    return { ok: false, error: "Seu acesso ao painel não está ativo. Fale com o proprietário." };
  }
  const next = String(fd.get("next") ?? "");
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/admin/login");
}

export async function requestPasswordReset(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const email = String(fd.get("email") ?? "");
  if (!z.string().email().safeParse(email).success) return { ok: false, error: "Informe um e-mail válido." };
  const sb = await createClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  await sb.auth.resetPasswordForEmail(email, { redirectTo: `${site}/auth/callback?next=/admin/nova-senha` });
  return { ok: true, message: "Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha." };
}
