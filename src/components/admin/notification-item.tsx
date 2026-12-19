"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { WhatsAppIcon } from "@/components/site/icons";
import { Badge } from "@/components/ui/badge";
import { markSentAction } from "@/app/admin/(painel)/notificacoes/actions";
import { fmtDateTime, phoneDisplay, waLink } from "@/lib/format";

const TYPE: Record<string, string> = {
  request_received: "Solicitação recebida", approved: "Aprovado", rejected: "Recusado", suggestion: "Sugestão de horário",
  rescheduled: "Horário alterado", cancelled: "Cancelado", reminder: "Lembrete",
};
const TONE: Record<string, string> = {
  queued: "bg-amber-500/15 text-amber-300 ring-amber-500/30", sent: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  failed: "bg-red-500/15 text-red-300 ring-red-500/30", skipped: "bg-zinc-500/15 text-zinc-300 ring-zinc-500/30",
};
const STATUS: Record<string, string> = { queued: "Na fila", sent: "Enviada", failed: "Falhou", skipped: "Ignorada" };

export interface NotificationView {
  id: string; type: string; to_phone: string; body: string; status: string; created_at: string;
  sent_at: string | null; sent_via: string | null; last_error: string | null; customer_name?: string | null;
}

export function NotificationItem({ n, statusLink }: { n: NotificationView; statusLink?: string }) {
  const text = statusLink ? `${n.body}\n\nAcompanhe: ${statusLink}` : n.body;
  return (
    <li className="rounded-xl border border-white/5 bg-coal/60 p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge className={TONE[n.status]}>{STATUS[n.status]}</Badge>
        <span className="font-medium text-bone">{TYPE[n.type] ?? n.type}</span>
        <span className="text-smoke">· {n.customer_name ? `${n.customer_name} · ` : ""}{phoneDisplay(n.to_phone)} · {fmtDateTime(n.created_at)}</span>
      </div>
      <p className="mt-2 whitespace-pre-line text-sm text-bone/85">{n.body}</p>
      {n.last_error && <p className="mt-1 text-xs text-red-300">Erro: {n.last_error}</p>}
      {n.status === "sent" && n.sent_at && <p className="mt-1 text-xs text-smoke">Enviada {n.sent_via === "manual" ? "manualmente" : "pela API"} em {fmtDateTime(n.sent_at)}</p>}
      {(n.status === "queued" || n.status === "failed") && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a href={waLink(n.to_phone, text)} target="_blank" rel="noopener"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600/90 desk:min-h-9 px-3 text-sm font-semibold text-white hover:bg-emerald-600">
            <WhatsAppIcon className="size-4" /> Abrir no WhatsApp
          </a>
          <ActionForm action={markSentAction}>
            <input type="hidden" name="id" value={n.id} />
            <SubmitButton size="sm" variant="subtle" pendingText="…">Marcar como enviada</SubmitButton>
          </ActionForm>
        </div>
      )}
    </li>
  );
}
