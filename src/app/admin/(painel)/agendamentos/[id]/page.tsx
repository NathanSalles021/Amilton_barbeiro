import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Phone } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPT_SELECT, listBarbers, normalizeAppt } from "@/lib/admin/queries";
import { Card, PageHeader } from "@/components/ui/card";
import { StatusBadge, PayBadge } from "@/components/admin/status";
import { AppointmentActions } from "@/components/admin/appointment-actions";
import { NotificationItem, type NotificationView } from "@/components/admin/notification-item";
import { PaymentForm, NotesForm } from "./forms";
import { PAYMENT_METHOD_LABEL, fmtDateLong, fmtDateTime, fmtTime, money, phoneDisplay, waLink } from "@/lib/format";
import { env } from "@/lib/env";

export const metadata = { title: "Agendamento" };

export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sb = await createClient();
  const { data } = await sb.from("appointments").select(APPT_SELECT).eq("id", id).maybeSingle();
  if (!data) notFound();
  const a = normalizeAppt(data);
  const canManage = staff.can("appointments.manage");
  const canOutcome = canManage || staff.barberId === a.barber_id;

  const [barbers, notifs, receipts, approver, conflicts] = await Promise.all([
    listBarbers(true),
    sb.from("notifications").select("*").eq("appointment_id", id).order("created_at", { ascending: false }),
    a.payment && staff.can("finance.view")
      ? sb.from("payment_receipts").select("id, storage_path, mime_type, uploaded_at").eq("payment_id", a.payment.id) : Promise.resolve({ data: [] }),
    a.approved_by ? sb.from("profiles").select("full_name").eq("id", a.approved_by).maybeSingle() : Promise.resolve({ data: null }),
    a.status === "pending"
      ? sb.from("appointments").select("id, starts_at, status, customer:customers(name)").eq("barber_id", a.barber_id)
          .in("status", ["pending", "confirmed"]).neq("id", id).lt("starts_at", a.ends_at).gt("blocked_until", a.starts_at)
      : Promise.resolve({ data: [] }),
  ]);
  const signed = await Promise.all((receipts.data ?? []).map(async (r) => {
    const { data: s } = await sb.storage.from("receipts").createSignedUrl(r.storage_path, 600);
    return { ...r, url: s?.signedUrl ?? null };
  }));
  const statusLink = `${env.siteUrl}/agendamento/${a.public_token}`;

  return (
    <>
      <Link href="/admin/agenda" className="mb-2 -ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-smoke hover:text-bone"><ArrowLeft className="size-4" /> Agenda</Link>
      <PageHeader title={a.customer?.name ?? "Agendamento"} description={`${a.service?.name} · ${fmtDateLong(a.starts_at)} às ${fmtTime(a.starts_at)}`} actions={<StatusBadge s={a.status} />} />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <Card>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div><dt className="text-smoke">Serviço</dt><dd className="font-medium">{a.service?.name} ({a.service?.duration_minutes} min)</dd></div>
              <div><dt className="text-smoke">Profissional</dt><dd className="font-medium">{a.barber?.name}</dd></div>
              <div><dt className="text-smoke">Horário</dt><dd className="font-medium">{fmtDateTime(a.starts_at)} – {fmtTime(a.ends_at)}</dd></div>
              <div><dt className="text-smoke">Valor</dt><dd className="font-medium">{money(a.price_cents)}
                {a.discount_cents > 0 && <span className="block text-xs font-normal text-smoke">{money(a.original_price_cents)} − {money(a.discount_cents)}{a.coupon ? ` (cupom ${a.coupon.code})` : " de desconto"}</span>}</dd></div>
              <div><dt className="text-smoke">Origem</dt><dd>{a.source === "public" ? "Site (solicitação do cliente)" : "Criado pela equipe"}</dd></div>
              <div><dt className="text-smoke">Solicitado em</dt><dd>{fmtDateTime(a.created_at)}</dd></div>
              {a.approved_at && <div><dt className="text-smoke">Aprovado</dt><dd>{fmtDateTime(a.approved_at)}{approver.data ? ` por ${approver.data.full_name}` : ""}</dd></div>}
              {a.status === "pending" && a.hold_expires_at && <div><dt className="text-smoke">Horário retido até</dt><dd>{fmtDateTime(a.hold_expires_at)}</dd></div>}
              {a.status === "pending" && !a.holds_slot && <div className="sm:col-span-2 rounded-lg bg-amber-500/10 p-3 text-amber-200">Este pedido não está retendo o horário. A aprovação vai verificar se ele ainda está livre.</div>}
              {a.rejection_reason && <div className="sm:col-span-2"><dt className="text-smoke">Motivo da recusa</dt><dd>{a.rejection_reason}</dd></div>}
              {a.cancellation_reason && <div className="sm:col-span-2"><dt className="text-smoke">Motivo do cancelamento</dt><dd>{a.cancellation_reason}</dd></div>}
              {a.suggested_starts_at && <div className="sm:col-span-2"><dt className="text-smoke">Sugestão enviada</dt><dd>{fmtDateTime(a.suggested_starts_at)} (aguardando o cliente)</dd></div>}
              {a.customer_notes && <div className="sm:col-span-2"><dt className="text-smoke">Observação do cliente</dt><dd className="whitespace-pre-line">{a.customer_notes}</dd></div>}
            </dl>
          </Card>

          {(conflicts.data?.length ?? 0) > 0 && (
            <Card className="border-amber-500/30">
              <p className="text-sm font-semibold text-amber-200">Outros pedidos para o mesmo horário deste profissional</p>
              <ul className="mt-2 space-y-1 text-sm">
                {conflicts.data!.map((c) => {
                  const cn = Array.isArray(c.customer) ? c.customer[0] : c.customer;
                  return <li key={c.id}><Link className="underline" href={`/admin/agendamentos/${c.id}`}>{cn?.name} · {fmtTime(c.starts_at)} · {c.status === "pending" ? "pendente" : "confirmado"}</Link></li>;
                })}
              </ul>
            </Card>
          )}

          {(canManage || canOutcome) && (
            <Card>
              <h2 className="mb-3 font-semibold">Ações</h2>
              <AppointmentActions id={a.id} status={a.status} startsAt={a.starts_at} barberId={a.barber_id}
                barbers={barbers.map((b) => ({ id: b.id, name: b.name }))} canManage={canManage} canOutcome={canOutcome} />
            </Card>
          )}

          <Card>
            <h2 className="mb-3 font-semibold">Mensagens ao cliente</h2>
            {notifs.data?.length ? (
              <ul className="space-y-3">{notifs.data.map((n) => <NotificationItem key={n.id} n={n as NotificationView} statusLink={statusLink} />)}</ul>
            ) : <p className="text-sm text-smoke">Nenhuma mensagem.</p>}
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          <Card>
            <h2 className="mb-2 font-semibold">Cliente</h2>
            <p className="font-medium">{a.customer?.name}</p>
            {a.customer?.phone && (
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                <a href={`tel:+${a.customer.phone}`} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-steel px-3 text-gold-light hover:bg-white/5 desk:min-h-9"><Phone className="size-4" aria-hidden /><span className="truncate">{phoneDisplay(a.customer.phone)}</span></a>
                <a href={waLink(a.customer.phone)} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-500/30 px-3 text-emerald-300 hover:bg-emerald-500/10 desk:min-h-9">WhatsApp</a>
              </div>
            )}
            {a.customer && <Link href={`/admin/clientes/${a.customer.id}`} className="mt-2 inline-flex min-h-11 items-center text-sm text-smoke underline desk:min-h-0">Ver histórico</Link>}
            <p className="mt-3 break-all text-xs text-smoke">Link do cliente: <a className="underline" href={statusLink} target="_blank" rel="noopener">{statusLink}</a></p>
          </Card>

          {a.payment && (staff.can("finance.view") || canOutcome) && (
            <Card>
              <h2 className="mb-2 font-semibold">Pagamento</h2>
              <div className="flex items-center justify-between text-sm">
                <span>{PAYMENT_METHOD_LABEL[a.payment.method]} · {money(a.payment.amount_cents)}</span>
                <PayBadge s={a.payment.status} />
              </div>
              {a.payment.paid_at && <p className="mt-1 text-xs text-smoke">Recebido em {fmtDateTime(a.payment.paid_at)}</p>}
              {signed.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm">
                  {signed.map((r) => <li key={r.id}>{r.url ? <a href={r.url} target="_blank" rel="noopener" className="text-gold-light underline">Comprovante de {fmtDateTime(r.uploaded_at)}</a> : "Comprovante indisponível"}</li>)}
                </ul>
              )}
              {staff.can("finance.manage") && <PaymentForm payment={a.payment} appointmentStatus={a.status} />}
            </Card>
          )}

          {canManage && (
            <Card>
              <h2 className="mb-2 font-semibold">Observações internas</h2>
              <NotesForm id={a.id} value={a.internal_notes ?? ""} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
