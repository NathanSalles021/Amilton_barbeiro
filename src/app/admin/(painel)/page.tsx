import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPT_SELECT, listBarbers, normalizeAppt } from "@/lib/admin/queries";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { FilterActions, FilterField, FilterForm, filterInputCls } from "@/components/admin/filters";
import { StatusBadge } from "@/components/admin/status";
import { RevenueChart, TopServicesChart } from "@/components/admin/charts";
import { PAYMENT_METHOD_LABEL, addDaysKey, fmtDateTime, fmtTime, localDateKey, localToIso, money } from "@/lib/format";
import type { PaymentMethod } from "@/lib/types";
import { AUDIT_ACTION, AUDIT_ENTITY } from "@/lib/admin/audit-labels";
import { CalendarDays, ClipboardCheck, Image as ImageIcon, Paintbrush, Scissors, Store, UserRound } from "lucide-react";

export const metadata = { title: "Dashboard" };

interface Stats {
  counts: Record<string, number>;
  today: { appointments: number; pending_requests: number };
  customers_total: number;
  revenue: null | { period_cents: number; today_cents: number; month_cents: number; pending_cents: number;
    daily: { day: string; cents: number }[]; by_method: { method: PaymentMethod; cents: number }[] };
  by_barber: { barber_id: string; name: string; completed: number; confirmed: number; no_show: number; revenue_cents: number | null }[];
  top_services: { service_id: string; name: string; count: number; revenue_cents: number | null }[];
}

function Stat({ label, value, hint, href }: { label: string; value: string | number; hint?: string; href?: string }) {
  const inner = (
    <Card className="h-full">
      <p className="text-xs uppercase tracking-wider text-smoke">{label}</p>
      <p className="mt-1 font-display text-2xl leading-tight text-bone tabular-nums min-[400px]:text-3xl sm:text-4xl">{value}</p>
      {hint && <p className="text-xs text-smoke">{hint}</p>}
    </Card>
  );
  return href ? <Link href={href} className="block hover:brightness-110">{inner}</Link> : inner;
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const today = localDateKey();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.de ?? "") ? sp.de! : `${today.slice(0, 8)}01`;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.ate ?? "") ? sp.ate! : today;
  const general = staff.can("reports.view");
  const barber = general ? (sp.barbeiro || null) : staff.barberId;

  const sb = await createClient();
  const [{ data: stats, error }, barbers, todayList] = await Promise.all([
    sb.rpc("dashboard_stats", { p_from: from, p_to: to, p_barber: barber }),
    general ? listBarbers() : Promise.resolve([]),
    (() => {
      let q = sb.from("appointments").select(APPT_SELECT).gte("starts_at", localToIso(today, "00:00"))
        .lt("starts_at", localToIso(addDaysKey(today, 1), "00:00")).in("status", ["pending", "confirmed", "completed", "no_show"]).order("starts_at");
      if (barber) q = q.eq("barber_id", barber);
      return q;
    })(),
  ]);
  if (error || !stats) {
    return <EmptyState title="Não foi possível carregar o dashboard" text={staff.barberId || general ? "Tente novamente." : "Seu usuário ainda não está vinculado a um profissional. Fale com o proprietário."} />;
  }
  const s = stats as Stats;

  // Série diária completa (dias sem receita = 0)
  const daily: { label: string; cents: number }[] = [];
  if (s.revenue) {
    const map = new Map(s.revenue.daily.map((d) => [d.day, d.cents]));
    for (let d = from, i = 0; d <= to && i < 370; d = addDaysKey(d, 1), i++) daily.push({ label: `${d.slice(8)}/${d.slice(5, 7)}`, cents: map.get(d) ?? 0 });
  }
  const appts = (todayList.data ?? []).map(normalizeAppt);

  // Visão geral do cadastro (dados reais do banco) e atividades recentes (só o proprietário lê o histórico)
  const owner = staff.role === "owner";
  const [svcRows, barberRows, galleryCount, recent, people] = general ? await Promise.all([
    sb.from("services").select("active"),
    sb.from("barbers").select("active"),
    sb.from("gallery_images").select("id", { count: "exact", head: true }).eq("published", true),
    owner ? sb.from("audit_log").select("id, created_at, actor_id, action, entity, entity_id").order("created_at", { ascending: false }).limit(8) : Promise.resolve({ data: [] }),
    owner ? sb.from("profiles").select("id, full_name") : Promise.resolve({ data: [] }),
  ]) : [null, null, null, null, null];
  const who = new Map(((people?.data ?? []) as { id: string; full_name: string }[]).map((p) => [p.id, p.full_name]));
  const cnt = (r: { data: { active: boolean }[] | null } | null) => ({ on: (r?.data ?? []).filter((x) => x.active).length, all: r?.data?.length ?? 0 });
  const svcCount = cnt(svcRows), barberCount = cnt(barberRows);
  const shortcuts = [
    staff.can("appointments.manage") && { href: "/admin/solicitacoes", label: "Aprovar pedidos", icon: ClipboardCheck },
    { href: "/admin/agenda", label: "Agenda", icon: CalendarDays },
    staff.can("content.manage") && { href: "/admin/site", label: "Personalizar site", icon: Paintbrush },
    staff.can("services.manage") && { href: "/admin/servicos", label: "Serviços e preços", icon: Scissors },
    staff.can("barbers.manage") && { href: "/admin/profissionais", label: "Profissionais", icon: UserRound },
    staff.can("content.manage") && { href: "/admin/conteudo", label: "Galeria", icon: ImageIcon },
    staff.can("settings.manage") && { href: "/admin/configuracoes", label: "Informações", icon: Store },
  ].filter(Boolean) as { href: string; label: string; icon: typeof Store }[];

  return (
    <>
      <PageHeader title={general ? "Dashboard" : `Olá, ${staff.name.split(" ")[0]}`} description="Números do período selecionado. Receita considera apenas pagamentos confirmados." />
      {sp.erro === "permissao" && <p className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">Você não tem permissão para acessar aquela página.</p>}

      <FilterForm action="/admin" label="Filtrar período">
        <FilterField label="De"><input type="date" name="de" defaultValue={from} className={filterInputCls} /></FilterField>
        <FilterField label="Até"><input type="date" name="ate" defaultValue={to} className={filterInputCls} /></FilterField>
        {general && (
          <FilterField label="Profissional" wide>
            <select name="barbeiro" defaultValue={sp.barbeiro ?? ""} className={filterInputCls}>
              <option value="">Todos</option>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </FilterField>
        )}
        <FilterActions reset="/admin" resetLabel="Mês atual" />
      </FilterForm>

      {general && (
        <nav aria-label="Atalhos" className="mb-5 grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
          {shortcuts.map((a) => (
            <Link key={a.href} href={a.href} className="flex min-h-14 items-center gap-3 rounded-xl border border-white/5 bg-graphite/70 px-3 text-sm font-medium transition hover:border-gold/40 hover:text-gold-light">
              <a.icon className="size-5 shrink-0 text-gold" aria-hidden /> <span className="leading-tight">{a.label}</span>
            </Link>
          ))}
        </nav>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {general && <>
          <Stat label="Profissionais ativos" value={barberCount.on} hint={`de ${barberCount.all} cadastrados`} href="/admin/profissionais" />
          <Stat label="Serviços ativos" value={svcCount.on} hint={`de ${svcCount.all} cadastrados`} href="/admin/servicos" />
        </>}
        <Stat label="Agendamentos hoje" value={s.today.appointments} href="/admin/agenda" />
        <Stat label="Solicitações pendentes" value={s.today.pending_requests} href={staff.can("appointments.manage") ? "/admin/solicitacoes" : undefined} />
        <Stat label="Confirmados (período)" value={s.counts.confirmed} />
        <Stat label="Concluídos (período)" value={s.counts.completed} />
        <Stat label="Cancelamentos" value={s.counts.cancelled} hint={`${s.counts.rejected} recusados · ${s.counts.no_show} faltas`} />
        <Stat label={general ? "Clientes cadastrados" : "Meus clientes"} value={s.customers_total} />
        {general && <Stat label="Fotos publicadas" value={galleryCount?.count ?? 0} href="/admin/conteudo" />}
        {s.revenue && <>
          <Stat label="Faturamento hoje" value={money(s.revenue.today_cents)} />
          <Stat label="Faturamento do mês" value={money(s.revenue.month_cents)} hint={`A receber (pendente): ${money(s.revenue.pending_cents)}`} />
        </>}
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-3">
        {s.revenue && (
          <Card className="xl:col-span-2">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="font-semibold">Receita confirmada por dia</h2>
              <p className="text-sm text-smoke">Total: <span className="text-bone">{money(s.revenue.period_cents)}</span></p>
            </div>
            {s.revenue.period_cents > 0 ? <RevenueChart data={daily} /> : <p className="py-16 text-center text-sm text-smoke">Nenhum pagamento confirmado no período.</p>}
            {s.revenue.by_method.length > 0 && (
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-smoke">
                {s.revenue.by_method.map((m) => <span key={m.method}>{PAYMENT_METHOD_LABEL[m.method]}: <span className="text-bone">{money(m.cents)}</span></span>)}
              </p>
            )}
          </Card>
        )}
        <Card>
          <h2 className="mb-3 font-semibold">Serviços mais procurados</h2>
          {s.top_services.length ? <TopServicesChart data={s.top_services.map((x) => ({ name: x.name, count: x.count }))} /> : <p className="text-sm text-smoke">Sem dados no período.</p>}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Hoje</h2>
          {appts.length === 0 ? <p className="text-sm text-smoke">Nenhum atendimento hoje.</p> : (
            <ul className="divide-y divide-white/5">
              {appts.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/agendamentos/${a.id}`} className="flex min-h-14 items-center gap-3 py-2 text-sm hover:text-gold-light">
                    <span className="w-12 shrink-0 font-display text-xl text-gold-light">{fmtTime(a.starts_at)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{a.customer?.name}</span>
                      <span className="block truncate text-xs text-smoke">{a.service?.name}{general ? ` · ${a.barber?.name}` : ""}</span>
                    </span>
                    <StatusBadge s={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {owner && (
          <Card className="xl:order-last xl:col-span-2">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="font-semibold">Atividades recentes</h2>
              <Link href="/admin/auditoria" className="inline-flex min-h-11 items-center text-sm text-gold-light underline desk:min-h-0">Ver tudo</Link>
            </div>
            {!recent?.data?.length ? <p className="text-sm text-smoke">Nenhuma alteração registrada ainda.</p> : (
              <ul className="divide-y divide-white/5 text-sm">
                {(recent.data as { id: number; created_at: string; actor_id: string | null; action: string; entity: string; entity_id: string | null }[]).map((r) => (
                  <li key={r.id} className="flex flex-wrap items-baseline gap-x-2 py-2.5">
                    <span className="text-xs text-smoke">{fmtDateTime(r.created_at)}</span>
                    <span><strong>{r.actor_id ? (who.get(r.actor_id) ?? "Usuário") : "Cliente / sistema"}</strong> {AUDIT_ACTION[r.action] ?? r.action} <strong>{AUDIT_ENTITY[r.entity] ?? r.entity}</strong></span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        <Card>
          <h2 className="mb-3 font-semibold">Desempenho por profissional</h2>
          {/* Celular: cards; telas maiores: tabela */}
          <ul className="space-y-2 sm:hidden">
            {s.by_barber.map((b) => (
              <li key={b.barber_id} className="rounded-xl bg-steel/40 p-3 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{b.name}</span>
                  {s.revenue && <span className="text-gold-light">{money(b.revenue_cents ?? 0)}</span>}
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-center text-xs text-smoke">
                  <div><dt>Concluídos</dt><dd className="text-base text-bone">{b.completed}</dd></div>
                  <div><dt>Confirmados</dt><dd className="text-base text-bone">{b.confirmed}</dd></div>
                  <div><dt>Faltas</dt><dd className="text-base text-bone">{b.no_show}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-smoke">
                <tr><th className="py-2">Profissional</th><th className="text-right">Concluídos</th><th className="text-right">Confirmados</th><th className="text-right">Faltas</th>{s.revenue && <th className="text-right">Receita</th>}</tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {s.by_barber.map((b) => (
                  <tr key={b.barber_id}>
                    <td className="py-2">{b.name}</td><td className="text-right">{b.completed}</td><td className="text-right">{b.confirmed}</td>
                    <td className="text-right">{b.no_show}</td>{s.revenue && <td className="text-right">{money(b.revenue_cents ?? 0)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
