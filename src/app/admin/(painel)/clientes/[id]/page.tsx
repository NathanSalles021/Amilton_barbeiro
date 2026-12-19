import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPT_SELECT, normalizeAppt } from "@/lib/admin/queries";
import { Card, PageHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/admin/status";
import { fmtDate, fmtDateTime, money, phoneDisplay, waLink } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { EditCustomerForm } from "../forms";

export const metadata = { title: "Cliente" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sb = await createClient();
  const [{ data: c }, { data: appts }, { data: ov }] = await Promise.all([
    sb.from("customers").select("*").eq("id", id).maybeSingle(),
    sb.from("appointments").select(APPT_SELECT).eq("customer_id", id).order("starts_at", { ascending: false }).limit(100),
    sb.from("customer_overview").select("visits, last_visit, no_shows").eq("id", id).maybeSingle(),
  ]);
  if (!c) notFound();
  const customer = c as Customer;
  const history = (appts ?? []).map(normalizeAppt);
  return (
    <>
      <Link href="/admin/clientes" className="mb-2 -ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-smoke hover:text-bone"><ArrowLeft className="size-4" /> Clientes</Link>
      <PageHeader title={customer.name} description={`${phoneDisplay(customer.phone)} · cliente desde ${fmtDate(customer.created_at)}`}
        actions={<a href={waLink(customer.phone)} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600/90 px-4 text-sm font-semibold text-white">WhatsApp</a>} />
      <div className="mb-5 grid grid-cols-3 gap-3">
        <Card><p className="text-xs text-smoke">Visitas</p><p className="font-display text-3xl">{ov?.visits ?? 0}</p></Card>
        <Card><p className="text-xs text-smoke">Último atendimento</p><p className="font-display text-3xl">{ov?.last_visit ? fmtDate(ov.last_visit) : "—"}</p></Card>
        <Card><p className="text-xs text-smoke">Faltas</p><p className="font-display text-3xl">{ov?.no_shows ?? 0}</p></Card>
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold">Dados e preferências</h2>
          {staff.can("customers.manage") ? <EditCustomerForm c={customer} /> : (
            <dl className="space-y-2 text-sm">
              <div><dt className="text-smoke">Preferências</dt><dd>{customer.preferences ?? "—"}</dd></div>
              <div><dt className="text-smoke">Observações</dt><dd>{customer.notes ?? "—"}</dd></div>
            </dl>
          )}
        </Card>
        <Card>
          <h2 className="mb-4 font-semibold">Histórico de atendimentos</h2>
          {history.length === 0 ? <p className="text-sm text-smoke">Sem atendimentos.</p> : (
            <ul className="divide-y divide-white/5">
              {history.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/agendamentos/${a.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2.5 text-sm hover:text-gold-light desk:min-h-0">
                    <span>{fmtDateTime(a.starts_at)} · {a.service?.name} · <span className="text-smoke">{a.barber?.name} · {money(a.price_cents)}</span></span>
                    <StatusBadge s={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
