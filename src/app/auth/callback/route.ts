import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";

/** Troca o código do link de e-mail (convite / redefinição de senha) por sessão. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const next = req.nextUrl.searchParams.get("next") ?? "/admin/nova-senha";
  if (code) {
    const sb = await createClient();
    await sb.auth.exchangeCodeForSession(code);
  }
  const safe = next.startsWith("/admin") || next.startsWith("/minha-conta") ? next : "/admin";
  // Atrás de proxy (Hostinger), req.url pode trazer o endereço interno (localhost:porta):
  // usa o domínio público configurado quando existir.
  const base = process.env.NEXT_PUBLIC_SITE_URL ? env.siteUrl : req.url;
  return NextResponse.redirect(new URL(safe, base));
}
