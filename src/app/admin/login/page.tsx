import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { adminAccessMode } from "@/lib/security/admin-access";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { Turnstile } from "@/components/ui/turnstile";
import { requestPasswordReset, signIn } from "./actions";
import { isDemoMode } from "@/lib/demo/mode";
import { DEMO_LOGINS, DEMO_PASSWORD } from "@/lib/demo/demo-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Entrar no painel", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; saiu?: string }> }) {
  const { next, saiu } = await searchParams;
  const mode = adminAccessMode();
  // Desenvolvimento local com ADMIN_DEV_ACCESS=1: entra direto (sessão real criada no servidor)
  if (mode === "dev-open" && !saiu) redirect(`/admin/acesso-dev${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  if (mode === "locked") {
    return (
      <main className="grid min-h-dvh place-items-center bg-grain px-4">
        <div className="w-full max-w-sm text-center">
          <p className="mb-6 font-display text-4xl uppercase"><span className="text-gold-gradient">Barbearia</span> dos Mano</p>
          <div className="rounded-2xl border border-white/5 bg-graphite/80 p-6">
            <Lock className="mx-auto size-8 text-gold" aria-hidden />
            <h1 className="mt-3 font-semibold">Painel temporariamente bloqueado</h1>
            <p className="mt-2 text-sm text-smoke">A área administrativa será liberada quando o acesso seguro do proprietário for ativado.</p>
            <Link href="/" className="mt-5 inline-flex min-h-11 items-center text-sm text-gold-light underline">Voltar ao site</Link>
          </div>
        </div>
      </main>
    );
  }
  return (
    <main className="grid min-h-dvh place-items-center bg-grain px-4">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center font-display text-4xl uppercase"><span className="text-gold-gradient">Barbearia</span> dos Mano</p>
        <div className="rounded-2xl border border-white/5 bg-graphite/80 p-6">
          <h1 className="mb-4 font-semibold">Área da equipe</h1>
          {mode === "dev-open" && (
            <p className="mb-4 rounded-xl border border-sky-400/30 bg-sky-500/10 p-3 text-xs text-sky-100">
              Você saiu do acesso de desenvolvimento. <a href="/admin/acesso-dev" className="font-semibold underline">Entrar de novo sem senha</a>
            </p>
          )}
          {isDemoMode() && (
            <div className="mb-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-100">
              <p className="mb-1 font-semibold">Modo demonstração (senha de todos: {DEMO_PASSWORD})</p>
              {DEMO_LOGINS.map((l) => <p key={l.email}><span className="font-mono">{l.email}</span> · {l.role}</p>)}
            </div>
          )}
          <ActionForm action={signIn} className="space-y-4">
            <input type="hidden" name="next" value={next ?? ""} />
            <Field label="E-mail"><Input name="email" type="email" autoComplete="email" required /></Field>
            <Field label="Senha"><Input name="password" type="password" autoComplete="current-password" required minLength={6} /></Field>
            <Turnstile action="login" />
            <SubmitButton className="w-full" pendingText="Entrando…">Entrar</SubmitButton>
          </ActionForm>
          <details className="mt-5 text-sm text-smoke">
            <summary className="flex min-h-11 cursor-pointer items-center">Esqueci minha senha</summary>
            <ActionForm action={requestPasswordReset} className="mt-3 space-y-3">
              <Field label="E-mail da conta"><Input name="email" type="email" autoComplete="email" placeholder="seu@email.com" required /></Field>
              <Turnstile action="senha" />
              <SubmitButton size="sm" variant="subtle" pendingText="Enviando…">Enviar link</SubmitButton>
            </ActionForm>
          </details>
        </div>
      </div>
    </main>
  );
}
