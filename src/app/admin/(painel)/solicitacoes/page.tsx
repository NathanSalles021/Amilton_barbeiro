import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { APPT_SELECT, listBarbers, normalizeAppt } from "@/lib/admin/queries";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { AppointmentActions } from "@/components/admin/appointment-actions";
import { PAYMENT_METHOD_LABEL, fmtDateLong, fmtDateTime, fmtTime, money, phoneDisplay } from "@/lib/format";

export const metadata = { title: "Solicitações" };

export default async function RequestsPage() {
  await requireStaff("appointments.manage");
  const sb = await createClient();
  // Manutenção (expira pedidos/retenções) pelo servidor: a função não é exposta a usuários logados
  try { await createAdminClient().rpc("release_expired_holds"); } catch { /* sem chave secreta: a rotina /api/cron cuida disso */ }
  const [{ data }, barbers] = await Promise.all([
    sb.from("appointments").select(APPT_SELECT).eq("status", "pending").order("starts_at"),
    listBarbers(true),
  ]);
  const rows = (data ?? []).map(normalizeAppt);
  // Pedidos que disputam o mesmo horário do mesmo profissional
  const clash = new Set<string>();
  rows.forEach((a) => rows.forEach((b) => {
    if (a.id !== b.id && a.barber_id === b.barber_id && a.starts_at < b.ends_at && b.starts_at < a.ends_at) clash.add(a.id);
  }));

  return (
    <>
      <PageHeader title="Solicitações" description="Pedidos feitos pelo site aguardando aprovação. Nada é confirmado automaticamente." />
      {rows.length === 0 ? <EmptyState title="Nenhuma solicitação pendente" text="Novos pedidos do site aparecem aqui." /> : (
        <ul className="grid gap-4 xl:grid-cols-2">
          {rows.map((a) => (
            <li key={a.id}>
              <Card className={clash.has(a.id) ? "border-amber-500/40" : ""}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/admin/agendamentos/${a.id}`} className="text-lg font-semibold hover:text-gold-light">{a.customer?.name}</Link>
                    <p className="text-sm text-smoke">{phoneDisplay(a.customer?.phone)}</p>
                  </div>
                  <p className="shrink-0 text-right text-sm">
                    <span className="block font-display text-2xl text-gold-light">{fmtTime(a.starts_at)}</span>
                    <span className="block max-w-[9rem] text-xs text-smoke first-letter:uppercase sm:max-w-none sm:text-sm">{fmtDateLong(a.starts_at)}</span>
                  </p>
                </div>
                <p className="mt-3 break-words text-sm">{a.service?.name} · <strong>{a.barber?.name}</strong> · {money(a.price_cents)} · {PAYMENT_METHOD_LABEL[a.payment_method]}</p>
                {a.customer_notes && <p className="mt-1 text-sm text-smoke">“{a.customer_notes}”</p>}
                <p className="mt-1 text-xs text-smoke">
                  Pedido em {fmtDateTime(a.created_at)}
                  {a.holds_slot && a.hold_expires_at ? ` · horário retido até ${fmtTime(a.hold_expires_at)}` : " · sem retenção de horário"}
                </p>
                {clash.has(a.id) && <p className="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-200">Há outro pedido para este mesmo horário. Só um poderá ser aprovado.</p>}
                <div className="mt-4">
                  <AppointmentActions id={a.id} status={a.status} startsAt={a.starts_at} barberId={a.barber_id}
                    barbers={barbers.map((b) => ({ id: b.id, name: b.name }))} canManage canOutcome={false} />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
