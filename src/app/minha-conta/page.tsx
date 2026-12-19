import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/env";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { Turnstile } from "@/components/ui/turnstile";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import {
  PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE, STATUS_LABEL, STATUS_TONE, fmtDateLong, fmtTime, money,
} from "@/lib/format";
import type { AppointmentStatus, PaymentMethod, PaymentStatus } from "@/lib/types";
import { customerSignOut, sendLoginLink } from "./actions";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type MyAppt = {
  token: string; status: AppointmentStatus; starts_at: string; service_name: string; barber_name: string;
  price_cents: number; discount_cents: number; payment_method: PaymentMethod; payment_status: PaymentStatus | null;
};

export default async function MyAccountPage() {
  const sb = hasSupabaseEnv() ? await createClient() : null;
  const user = sb ? (await sb.auth.getUser()).data.user : null;

  if (!sb || !user) {
    return (
      <main className="grid min-h-dvh place-items-center bg-grain px-4">
        <div className="w-full max-w-sm">
          <p className="mb-6 text-center font-display text-4xl uppercase"><span className="text-gold-gradient">Barbearia</span> dos Mano</p>
          <div className="rounded-2xl border border-white/5 bg-graphite/80 p-6">
            <h1 className="mb-1 font-semibold">Minha conta</h1>
            <p className="mb-4 text-sm text-smoke">Entre com seu e-mail para acompanhar os agendamentos feitos enquanto estiver conectado.</p>
            <ActionForm action={sendLoginLink} className="space-y-4">
              <Field label="E-mail"><Input name="email" type="email" autoComplete="email" required /></Field>
              <Turnstile action="minha_conta" />
              <SubmitButton className="w-full" pendingText="Enviando…">Receber link de acesso</SubmitButton>
            </ActionForm>
            <p className="mt-5 text-xs text-smoke">Não precisa de conta para agendar: o link do seu agendamento também mostra o status.</p>
          </div>
          <p className="mt-4 text-center text-sm"><Link href="/" className="text-smoke hover:text-bone">Voltar ao site</Link></p>
        </div>
      </main>
    );
  }

  const { data } = await sb.rpc("my_appointments");
  const appts = (data ?? []) as MyAppt[];

  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl uppercase">Minha conta</h1>
          <p className="text-sm text-smoke">{user.email}</p>
        </div>
        <form action={customerSignOut}><button className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-smoke hover:bg-white/5 hover:text-bone">Sair</button></form>
      </div>
      <ButtonLink href="/agendar" className="mb-6">Novo agendamento</ButtonLink>
      {appts.length === 0 ? (
        <p className="rounded-2xl border border-white/5 bg-graphite/70 p-6 text-sm text-smoke">
          Nenhum agendamento vinculado a esta conta ainda. Os pedidos feitos com você conectado aparecem aqui.
        </p>
      ) : (
        <ul className="space-y-3">
          {appts.map((a) => (
            <li key={a.token}>
              <Link href={`/agendamento/${a.token}`} className="block rounded-2xl border border-white/5 bg-graphite/70 p-4 transition hover:border-gold/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{a.service_name} · {a.barber_name}</span>
                  <Badge className={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>
                </div>
                <p className="mt-1 text-sm text-smoke first-letter:uppercase">{fmtDateLong(a.starts_at)} às {fmtTime(a.starts_at)}</p>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  {money(a.price_cents)}{a.discount_cents > 0 && <span className="text-xs text-smoke">(desconto de {money(a.discount_cents)})</span>}
                  <span className="text-smoke">· {PAYMENT_METHOD_LABEL[a.payment_method]}</span>
                  {a.payment_status && <Badge className={PAYMENT_STATUS_TONE[a.payment_status]}>{PAYMENT_STATUS_LABEL[a.payment_status]}</Badge>}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
