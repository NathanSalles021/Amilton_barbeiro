import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { requestPasswordReset, signIn } from "./actions";

export const metadata: Metadata = { title: "Entrar no painel", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center bg-grain px-4">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center font-display text-4xl uppercase"><span className="text-gold-gradient">Barbearia</span> dos Mano</p>
        <div className="rounded-2xl border border-white/5 bg-graphite/80 p-6">
          <h1 className="mb-4 font-semibold">Área da equipe</h1>
          <ActionForm action={signIn} className="space-y-4">
            <input type="hidden" name="next" value={next ?? ""} />
            <Field label="E-mail"><Input name="email" type="email" autoComplete="email" required /></Field>
            <Field label="Senha"><Input name="password" type="password" autoComplete="current-password" required minLength={6} /></Field>
            <SubmitButton className="w-full" pendingText="Entrando…">Entrar</SubmitButton>
          </ActionForm>
          <details className="mt-5 text-sm text-smoke">
            <summary className="cursor-pointer">Esqueci minha senha</summary>
            <ActionForm action={requestPasswordReset} className="mt-3 space-y-3">
              <Input name="email" type="email" placeholder="seu@email.com" required />
              <SubmitButton size="sm" variant="subtle" pendingText="Enviando…">Enviar link</SubmitButton>
            </ActionForm>
          </details>
        </div>
      </div>
    </main>
  );
}
