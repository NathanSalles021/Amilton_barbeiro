import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { Turnstile } from "@/components/ui/turnstile";
import { requestPasswordReset, signIn } from "./actions";
import { isDemoMode } from "@/lib/demo/mode";
import { DEMO_LOGINS, DEMO_PASSWORD } from "@/lib/demo/demo-data";

export const metadata: Metadata = { title: "Entrar no painel", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-grain px-4">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center font-display text-4xl uppercase"><span className="text-gold-gradient">Barbearia</span> dos Mano</p>
        <div className="rounded-2xl border border-white/5 bg-graphite/80 p-6">
          <h1 className="mb-4 font-semibold">Área da equipe</h1>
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
