import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBarbers } from "@/lib/admin/queries";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { PayBadge } from "@/components/admin/status";
import { RevenueChart } from "@/components/admin/charts";
import {
  PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, addDaysKey, fmtDate, fmtDateTime, localDateKey, localToIso, money,
} from "@/lib/format";
import type { PaymentMethod, PaymentStatus } from "@/lib/types";

export const metadata = { title: "Financeiro" };

type PayRow = {
  id: string; method: PaymentMethod; amount_cents: number; status: PaymentStatus; paid_at: string | null; created_at: string;
  appointment: { id: string; starts_at: string; status: string; barber_id: string; service_id: string;
    customer: { name: string } | null; barber: { name: string } | null; service: { name: string } | null } | null;
};

export default async function FinancePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("finance.view");
  const sp = await searchParams;
  const today = localDateKey();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.de ?? "") ? sp.de! : `${today.slice(0, 8)}01`;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.ate ?? "") ? sp.ate! : today;
  const fromIso = localToIso(from, "00:00"), toIso = localToIso(addDaysKey(to, 1), "00:00");
  const sb = await createClient();

  // Recebidos: pelo momento da confirmação do pagamento (paid_at)
  let received = sb.from("payments").select("id, method, amount_cents, status, paid_at, created_at, appointment:appointments!inner(id, starts_at, status, barber_id, service_id, customer:customers(name), barber:barbers!appointments_barber_id_fkey(name), service:services(name))")
    .eq("status", "confirmed").gte("paid_at", fromIso).lt("paid_at", toIso).order("paid_at", { ascending: false });
  // Em aberto: pagamentos ainda não recebidos de atendimentos confirmados/concluídos
  let open = sb.from("payments").select("id, method, amount_cents, status, paid_at, created_at, appointment:appointments!inner(id, starts_at, status, barber_id, service_id, customer:customers(name), barber:barbers!appointments_barber_id_fkey(name), service:services(name))")
    .in("status", ["pending", "in_review"]).in("appointment.status", ["confirmed", "completed"]).order("created_at");
  if (sp.barbeiro) { received = received.eq("appointment.barber_id", sp.barbeiro); open = open.eq("appointment.barber_id", sp.barbeiro); }
  if (sp.metodo && sp.metodo in PAYMENT_METHOD_LABEL) { received = received.eq("method", sp.metodo); open = open.eq("method", sp.metodo); }

  const yearAgo = localToIso(`${addDaysKey(today, -365).slice(0, 8)}01`, "00:00");
  const [r1, r2, barbers, monthsQ] = await Promise.all([
    received, open, listBarbers(),
    sb.from("payments").select("amount_cents, paid_at").eq("status", "confirmed").gte("paid_at", yearAgo),
  ]);
  const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] ?? null : v);
  const norm = (rows: unknown[] | null) => (rows ?? []).map((r) => {
    const x = r as PayRow & { appointment: unknown };
    const a = one(x.appointment as PayRow["appointment"] | PayRow["appointment"][]);
    return { ...x, appointment: a && { ...a, customer: one(a.customer as never), barber: one(a.barber as never), service: one(a.service as never) } } as PayRow;
  });
  const rec = norm(r1.data), pend = norm(r2.data);
  const total = rec.reduce((s, p) => s + p.amount_cents, 0);
  const pendTotal = pend.reduce((s, p) => s + p.amount_cents, 0);
  const group = (key: (p: PayRow) => string) => {
    const m = new Map<string, number>();
    rec.forEach((p) => m.set(key(p), (m.get(key(p)) ?? 0) + p.amount_cents));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const byBarber = group((p) => p.appointment?.barber?.name ?? "—");
  const byService = group((p) => p.appointment?.service?.name ?? "—");
  const byMethod = group((p) => PAYMENT_METHOD_LABEL[p.method]);
  const dailyMap = new Map<string, number>();
  rec.forEach((p) => { const k = localDateKey(new Date(p.paid_at!)); dailyMap.set(k, (dailyMap.get(k) ?? 0) + p.amount_cents); });
  const daily: { label: string; cents: number }[] = [];
  for (let d = from, i = 0; d <= to && i < 370; d = addDaysKey(d, 1), i++) daily.push({ label: `${d.slice(8)}/${d.slice(5, 7)}`, cents: dailyMap.get(d) ?? 0 });
  const monthly = new Map<string, number>();
  (monthsQ.data ?? []).forEach((p) => { const k = localDateKey(new Date(p.paid_at!)).slice(0, 7); monthly.set(k, (monthly.get(k) ?? 0) + p.amount_cents); });

  const Breakdown = ({ title, rows }: { title: string; rows: [string, number][] }) => (
    <Card>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-smoke">Sem receitas.</p> : (
        <ul className="space-y-1.5 text-sm">{rows.map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><span className="font-medium">{money(v)}</span></li>)}</ul>
      )}
    </Card>
  );

  return (
    <>
      <PageHeader title="Financeiro" description="Receita = somente pagamentos confirmados manualmente. Pendentes e em análise não entram no faturamento." />
      <form className="mb-6 flex flex-wrap items-end gap-2 text-sm" action="/admin/financeiro">
        <label className="space-y-1"><span className="block text-xs text-smoke">De</span><input type="date" name="de" defaultValue={from} className="rounded-lg border border-steel bg-coal px-2 py-1.5" /></label>
        <label className="space-y-1"><span className="block text-xs text-smoke">Até</span><input type="date" name="ate" defaultValue={to} className="rounded-lg border border-steel bg-coal px-2 py-1.5" /></label>
        <label className="space-y-1"><span className="block text-xs text-smoke">Profissional</span>
          <select name="barbeiro" defaultValue={sp.barbeiro ?? ""} className="rounded-lg border border-steel bg-coal px-2 py-1.5"><option value="">Todos</option>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label className="space-y-1"><span className="block text-xs text-smoke">Forma</span>
          <select name="metodo" defaultValue={sp.metodo ?? ""} className="rounded-lg border border-steel bg-coal px-2 py-1.5"><option value="">Todas</option>{Object.entries(PAYMENT_METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button className="rounded-lg bg-steel px-3 py-1.5">Aplicar</button>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card><p className="text-xs uppercase tracking-wider text-smoke">Recebido no período</p><p className="font-display text-4xl">{money(total)}</p><p className="text-xs text-smoke">{rec.length} pagamentos</p></Card>
        <Card><p className="text-xs uppercase tracking-wider text-smoke">Em aberto (a receber)</p><p className="font-display text-4xl text-amber-300">{money(pendTotal)}</p><p className="text-xs text-smoke">{pend.length} pagamentos</p></Card>
        <Card><p className="text-xs uppercase tracking-wider text-smoke">Ticket médio</p><p className="font-display text-4xl">{money(rec.length ? Math.round(total / rec.length) : 0)}</p></Card>
        <Card><p className="text-xs uppercase tracking-wider text-smoke">Em análise (PIX)</p><p className="font-display text-4xl">{pend.filter((p) => p.status === "in_review").length}</p></Card>
      </div>

      <Card className="mt-5"><h2 className="mb-3 font-semibold">Receita diária</h2>{total > 0 ? <RevenueChart data={daily} /> : <p className="py-10 text-center text-sm text-smoke">Nenhum pagamento confirmado no período.</p>}</Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
        <Breakdown title="Por profissional" rows={byBarber} />
        <Breakdown title="Por serviço" rows={byService} />
        <Breakdown title="Por forma de pagamento" rows={byMethod} />
        <Card>
          <h2 className="mb-3 font-semibold">Faturamento mensal</h2>
          <ul className="space-y-1.5 text-sm">{[...monthly.entries()].sort().reverse().map(([k, v]) => <li key={k} className="flex justify-between"><span>{k.slice(5)}/{k.slice(0, 4)}</span><span className="font-medium">{money(v)}</span></li>)}</ul>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 font-semibold">Pagamentos em aberto</h2>
      {pend.length === 0 ? <EmptyState title="Nenhum pagamento em aberto" /> : <PayTable rows={pend} />}
      <h2 className="mb-3 mt-8 font-semibold">Histórico de recebimentos</h2>
      {rec.length === 0 ? <EmptyState title="Nenhum recebimento no período" /> : <PayTable rows={rec} />}
    </>
  );
}

function PayTable({ rows }: { rows: PayRow[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/5">
      <table className="w-full text-sm">
        <thead className="bg-graphite text-left text-xs uppercase tracking-wider text-smoke">
          <tr><th className="px-4 py-3">Atendimento</th><th className="px-4">Cliente</th><th className="px-4">Profissional</th><th className="px-4">Forma</th><th className="px-4 text-right">Valor</th><th className="px-4">Status</th><th className="px-4">Recebido em</th></tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {rows.map((p) => (
            <tr key={p.id} className="hover:bg-white/[0.02]">
              <td className="px-4 py-2.5">{p.appointment && <Link className="hover:text-gold-light" href={`/admin/agendamentos/${p.appointment.id}`}>{fmtDate(p.appointment.starts_at)} · {p.appointment.service?.name}</Link>}</td>
              <td className="px-4">{p.appointment?.customer?.name}</td><td className="px-4">{p.appointment?.barber?.name}</td>
              <td className="px-4">{PAYMENT_METHOD_LABEL[p.method]}</td><td className="px-4 text-right">{money(p.amount_cents)}</td>
              <td className="px-4"><PayBadge s={p.status} /><span className="sr-only">{PAYMENT_STATUS_LABEL[p.status]}</span></td>
              <td className="px-4">{p.paid_at ? fmtDateTime(p.paid_at) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
