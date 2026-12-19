import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import { getPublicData } from "@/lib/public-data";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import {
  PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE, STATUS_LABEL, STATUS_TONE,
  fmtDateLong, fmtDateTime, fmtTime, money, waLink,
} from "@/lib/format";
import type { AppointmentStatus, PaymentMethod, PaymentStatus } from "@/lib/types";
import { AcceptSuggestion, CancelBooking, CopyButton, ReceiptUpload } from "./client";
import { WhatsAppIcon } from "@/components/site/icons";

export const metadata: Metadata = { title: "Meu agendamento", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

interface Booking {
  status: AppointmentStatus; starts_at: string; service_name: string; price_cents: number; barber_name: string;
  original_price_cents: number | null; discount_cents: number | null; coupon_code: string | null;
  customer_name: string; payment_method: PaymentMethod; payment_status: PaymentStatus | null; has_receipt: boolean;
  rejection_reason: string | null; cancellation_reason: string | null; suggested_starts_at: string | null;
  suggested_barber_name: string | null; suggestion_message: string | null; can_cancel: boolean;
}

export default async function BookingStatusPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ novo?: string }> }) {
  const { token } = await params;
  const { novo } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const sb = createPublicClient();
  if (!sb) notFound();
  const [{ data }, pub] = await Promise.all([sb.rpc("get_booking_by_token", { p_token: token }), getPublicData()]);
  if (!data) notFound();
  const b = data as Booking;
  const s = pub?.settings;
  const first = b.customer_name.split(" ")[0];
  const showPix = b.payment_method === "pix" && s?.pix_key && ["pending", "confirmed"].includes(b.status)
    && b.payment_status && ["pending", "in_review", "rejected"].includes(b.payment_status);
  const canRetry = ["rejected", "expired", "cancelled"].includes(b.status);

  const hero = {
    pending: { icon: Clock3, title: "Aguardando aprovação", text: `${first}, recebemos sua solicitação. A barbearia vai analisar e você será avisado pelo WhatsApp. Guarde este link para acompanhar.` },
    confirmed: { icon: CheckCircle2, title: "Horário confirmado", text: `Tudo certo, ${first}! Te esperamos no horário marcado.` },
    rejected: { icon: XCircle, title: "Solicitação recusada", text: "Infelizmente não conseguimos atender neste horário. Escolha outro horário abaixo." },
    cancelled: { icon: XCircle, title: "Agendamento cancelado", text: "Este agendamento foi cancelado." },
    expired: { icon: XCircle, title: "Solicitação expirada", text: "A solicitação não foi analisada a tempo. Faça um novo pedido." },
    completed: { icon: CheckCircle2, title: "Atendimento concluído", text: `Valeu pela visita, ${first}!` },
    no_show: { icon: XCircle, title: "Não compareceu", text: "Este atendimento foi marcado como não comparecido." },
  }[b.status];
  const Icon = hero.icon;

  return (
    <main className="min-h-dvh bg-grain px-4 py-10">
      <div className="mx-auto max-w-lg space-y-5">
        <Link href="/" className="inline-flex min-h-11 items-center font-display text-xl tracking-wider"><span><span className="text-gold-gradient">Barbearia</span> dos Mano</span></Link>
        <div className="rounded-2xl border border-white/5 bg-graphite/80 p-6 text-center">
          <Icon className={`mx-auto size-12 ${b.status === "confirmed" || b.status === "completed" ? "text-emerald-400" : b.status === "pending" ? "text-gold" : "text-red-400"}`} />
          {novo && b.status === "pending" && <p className="mt-3 text-sm font-semibold text-gold-light">Solicitação enviada!</p>}
          <h1 className="mt-2 font-display text-4xl uppercase">{hero.title}</h1>
          <p className="mt-2 text-sm text-bone/80">{hero.text}</p>
          <div className="mt-3"><Badge className={STATUS_TONE[b.status]}>{STATUS_LABEL[b.status]}</Badge></div>
        </div>

        <dl className="divide-y divide-white/5 rounded-2xl border border-white/5 bg-graphite/70 text-sm">
          {[
            ["Serviço", b.service_name],
            ["Profissional", b.barber_name],
            ["Data", fmtDateLong(b.starts_at)],
            ["Horário", fmtTime(b.starts_at)],
            ...(b.discount_cents ? [["Valor do serviço", money(b.original_price_cents)], [`Cupom ${b.coupon_code ?? ""}`.trim(), `− ${money(b.discount_cents)}`]] : []),
            [b.discount_cents ? "Total" : "Valor", money(b.price_cents)],
            ["Pagamento", PAYMENT_METHOD_LABEL[b.payment_method]],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 px-4 py-3"><dt className="text-smoke">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
          ))}
          {b.payment_status && (
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-smoke">Status do pagamento</dt>
              <dd><Badge className={PAYMENT_STATUS_TONE[b.payment_status]}>{PAYMENT_STATUS_LABEL[b.payment_status]}</Badge></dd></div>
          )}
        </dl>

        {b.status === "rejected" && b.rejection_reason && <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-200">Motivo: {b.rejection_reason}</p>}
        {b.status === "cancelled" && b.cancellation_reason && <p className="rounded-xl bg-zinc-500/10 p-4 text-sm text-zinc-300">Motivo: {b.cancellation_reason}</p>}

        {b.status === "pending" && b.suggested_starts_at && (
          <div className="space-y-3 rounded-2xl border border-gold/30 bg-gold/5 p-5">
            <p className="flex items-center gap-2 font-semibold text-gold-light"><CalendarClock className="size-5" /> A barbearia sugeriu outro horário</p>
            <p className="text-sm">{fmtDateTime(b.suggested_starts_at)}{b.suggested_barber_name ? ` com ${b.suggested_barber_name}` : ""}</p>
            {b.suggestion_message && <p className="text-sm text-smoke">“{b.suggestion_message}”</p>}
            <AcceptSuggestion token={token} />
            <p className="text-xs text-smoke">Ao aceitar, seu pedido é atualizado e segue para aprovação final.</p>
          </div>
        )}

        {showPix && s && (
          <div className="space-y-3 rounded-2xl border border-white/5 bg-graphite/70 p-5">
            <p className="font-semibold">Pagamento via PIX</p>
            <div className="rounded-xl bg-coal p-3">
              <p className="text-xs text-smoke">Chave PIX</p>
              <p className="break-all font-mono text-sm">{s.pix_key}</p>
              {s.pix_receiver_name && <p className="mt-1 text-xs text-smoke">Recebedor: <span className="text-bone">{s.pix_receiver_name}</span></p>}
            </div>
            <CopyButton value={s.pix_key!} />
            <p className="text-sm text-bone/80">
              {s.pix_instructions ?? `Pague ${money(b.price_cents)} usando a chave acima e confira o nome do recebedor antes de confirmar.`}
            </p>
            <p className="text-xs text-smoke">O pagamento é conferido manualmente pela barbearia. Enviar o comprovante não confirma o agendamento.</p>
            {s.pix_receipt_upload_enabled && (
              b.has_receipt && b.payment_status === "in_review"
                ? <p className="text-sm text-sky-300">Comprovante recebido, em análise.</p>
                : <ReceiptUpload token={token} />
            )}
          </div>
        )}

        <div className="space-y-2">
          {canRetry && <ButtonLink href={`/agendar?refazer=${token}`} size="lg" className="w-full">Solicitar outro horário</ButtonLink>}
          {s?.whatsapp_phone && (
            <ButtonLink href={waLink(s.whatsapp_phone, `Olá! Sobre meu agendamento de ${b.service_name} em ${fmtDateTime(b.starts_at)}.`)}
              variant="subtle" className="w-full" target="_blank" rel="noopener">
              <WhatsAppIcon className="size-4 text-emerald-400" /> Falar com a barbearia
            </ButtonLink>
          )}
          {b.can_cancel && <CancelBooking token={token} />}
        </div>
      </div>
    </main>
  );
}
