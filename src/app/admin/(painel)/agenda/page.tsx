import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPT_SELECT, listBarbers, normalizeAppt, type ApptRow } from "@/lib/admin/queries";
import { PageHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import {
  STATUS_LABEL, STATUS_TONE, WEEKDAYS_SHORT, addDaysKey, fmtDateLong, fmtTime, localDateKey, localToIso, weekdayOfKey,
} from "@/lib/format";
import type { AppointmentStatus } from "@/lib/types";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

export const metadata = { title: "Agenda" };
type View = "day" | "week" | "month";

const minutesOfDay = (iso: string) => { const [h, m] = fmtTime(iso).split(":").map(Number); return h * 60 + m; };

export default async function AgendaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const view = (["day", "week", "month"].includes(sp.view ?? "") ? sp.view : "day") as View;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : localDateKey();
  const canAll = staff.can("appointments.manage") || staff.can("reports.view");
  const barberFilter = canAll ? (sp.barber || null) : staff.barberId;
  const statusFilter = (sp.status && sp.status in STATUS_LABEL ? sp.status : null) as AppointmentStatus | null;

  let start = date, end = addDaysKey(date, 1);
  if (view === "week") { start = addDaysKey(date, -weekdayOfKey(date)); end = addDaysKey(start, 7); }
  if (view === "month") {
    const first = `${date.slice(0, 8)}01`;
    start = addDaysKey(first, -weekdayOfKey(first));
    end = addDaysKey(start, 42);
  }

  const sb = await createClient();
  let q = sb.from("appointments").select(APPT_SELECT)
    .gte("starts_at", localToIso(start, "00:00")).lt("starts_at", localToIso(end, "00:00")).order("starts_at");
  if (barberFilter) q = q.eq("barber_id", barberFilter);
  if (statusFilter) q = q.eq("status", statusFilter);
  else q = q.not("status", "in", "(rejected,expired)");
  const [{ data }, allBarbers] = await Promise.all([q, listBarbers(true)]);
  const appts = (data ?? []).map(normalizeAppt);
  const barbers = barberFilter ? allBarbers.filter((b) => b.id === barberFilter) : allBarbers;

  const link = (o: Record<string, string | null | undefined>) => {
    const p = new URLSearchParams();
    const merged = { view, date, barber: canAll ? (sp.barber ?? "") : "", status: sp.status ?? "", ...o };
    Object.entries(merged).forEach(([k, v]) => v && p.set(k, v));
    return `/admin/agenda?${p}`;
  };
  const step = view === "day" ? 1 : view === "week" ? 7 : 0;
  const prev = view === "month" ? `${addDaysKey(`${date.slice(0, 8)}01`, -1).slice(0, 8)}01` : addDaysKey(date, -step);
  const next = view === "month" ? `${addDaysKey(`${date.slice(0, 8)}01`, 32).slice(0, 8)}01` : addDaysKey(date, step);
  const title = view === "month"
    ? new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date.slice(0, 8)}15T12:00:00Z`))
    : view === "week" ? `Semana de ${start.slice(8)}/${start.slice(5, 7)}` : fmtDateLong(localToIso(date, "12:00"));

  return (
    <>
      <PageHeader title={canAll ? "Agenda" : "Minha agenda"} actions={staff.can("appointments.manage") && (
        <ButtonLink href={`/admin/agendamentos/novo?date=${date}${barberFilter ? `&barber=${barberFilter}` : ""}`}><Plus className="size-4" /> Novo agendamento</ButtonLink>
      )} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-steel p-1 text-sm">
          {(["day", "week", "month"] as View[]).map((v) => (
            <Link key={v} href={link({ view: v })} className={cn("rounded-lg px-3 py-1.5", view === v ? "bg-gold text-ink font-semibold" : "text-smoke hover:text-bone")}>
              {v === "day" ? "Dia" : v === "week" ? "Semana" : "Mês"}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Link href={link({ date: prev })} className="rounded-lg p-2 hover:bg-white/5" aria-label="Anterior"><ChevronLeft className="size-5" /></Link>
          <Link href={link({ date: localDateKey() })} className="rounded-lg px-3 py-1.5 text-sm hover:bg-white/5">Hoje</Link>
          <Link href={link({ date: next })} className="rounded-lg p-2 hover:bg-white/5" aria-label="Próximo"><ChevronRight className="size-5" /></Link>
        </div>
        <p className="font-semibold first-letter:uppercase">{title}</p>
        <form className="ml-auto flex flex-wrap gap-2" action="/admin/agenda">
          <input type="hidden" name="view" value={view} /><input type="hidden" name="date" value={date} />
          {canAll && (
            <select name="barber" defaultValue={sp.barber ?? ""} className="rounded-lg border border-steel bg-coal px-2 py-1.5 text-sm" aria-label="Profissional">
              <option value="">Todos os profissionais</option>
              {allBarbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}
          <select name="status" defaultValue={sp.status ?? ""} className="rounded-lg border border-steel bg-coal px-2 py-1.5 text-sm" aria-label="Status">
            <option value="">Ativos (sem recusados/expirados)</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="rounded-lg bg-steel px-3 py-1.5 text-sm">Filtrar</button>
        </form>
      </div>

      {view === "day" && <DayView appts={appts} barbers={barbers.map((b) => ({ id: b.id, name: b.name }))} />}
      {view === "week" && <WeekView appts={appts} start={start} link={link} />}
      {view === "month" && <MonthView appts={appts} start={start} month={date.slice(0, 7)} link={link} />}
    </>
  );
}

function ApptChip({ a, showBarber = true }: { a: ApptRow; showBarber?: boolean }) {
  return (
    <Link href={`/admin/agendamentos/${a.id}`} className={cn("block rounded-lg px-2 py-1.5 text-xs ring-1 ring-inset hover:brightness-125", STATUS_TONE[a.status])}>
      <span className="font-semibold">{fmtTime(a.starts_at)}</span> {a.customer?.name}
      <span className="block truncate opacity-80">{a.service?.name}{showBarber ? ` · ${a.barber?.name}` : ""}</span>
    </Link>
  );
}

function DayView({ appts, barbers }: { appts: ApptRow[]; barbers: { id: string; name: string }[] }) {
  const mins = appts.flatMap((a) => [minutesOfDay(a.starts_at), minutesOfDay(a.ends_at)]);
  const from = Math.min(7 * 60, ...mins.map((m) => Math.floor(m / 60) * 60));
  const to = Math.max(21 * 60, ...mins.map((m) => Math.ceil(m / 60) * 60));
  const PX = 1.4; // px por minuto
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from / 60 + i);
  if (!barbers.length) return <p className="text-smoke">Nenhum profissional ativo.</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/5 bg-graphite/50">
      <div className="grid min-w-[640px]" style={{ gridTemplateColumns: `56px repeat(${barbers.length}, minmax(160px, 1fr))` }}>
        <div className="border-b border-white/5" />
        {barbers.map((b) => <div key={b.id} className="border-b border-l border-white/5 px-3 py-2 text-sm font-semibold">{b.name}</div>)}
        <div className="relative" style={{ height: (to - from) * PX }}>
          {hours.map((h) => <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] text-smoke" style={{ top: (h * 60 - from) * PX }}>{String(h).padStart(2, "0")}:00</span>)}
        </div>
        {barbers.map((b) => (
          <div key={b.id} className="relative border-l border-white/5" style={{ height: (to - from) * PX }}>
            {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-white/[0.04]" style={{ top: (h * 60 - from) * PX }} />)}
            {appts.filter((a) => a.barber_id === b.id).map((a) => {
              const top = (minutesOfDay(a.starts_at) - from) * PX;
              const h = Math.max(28, (minutesOfDay(a.ends_at) - minutesOfDay(a.starts_at)) * PX - 2);
              return (
                <Link key={a.id} href={`/admin/agendamentos/${a.id}`} style={{ top, height: h }}
                  className={cn("absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1 text-xs ring-1 ring-inset hover:z-10 hover:brightness-125", STATUS_TONE[a.status])}
                  title={`${STATUS_LABEL[a.status]} · ${a.customer?.name} · ${a.service?.name}`}>
                  <span className="font-semibold">{fmtTime(a.starts_at)}</span> {a.customer?.name}
                  <span className="block truncate opacity-80">{a.service?.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function WeekView({ appts, start, link }: { appts: ApptRow[]; start: string; link: (o: Record<string, string>) => string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDaysKey(start, i));
  const today = localDateKey();
  return (
    <div className="grid gap-2 md:grid-cols-7">
      {days.map((d) => {
        const list = appts.filter((a) => localDateKey(new Date(a.starts_at)) === d);
        return (
          <div key={d} className={cn("rounded-xl border bg-graphite/50 p-2 md:min-h-32", d === today ? "border-gold/50" : "border-white/5")}>
            <Link href={link({ view: "day", date: d })} className="mb-2 flex items-baseline justify-between text-sm hover:text-gold-light">
              <span className="font-semibold">{WEEKDAYS_SHORT[weekdayOfKey(d)]} {d.slice(8)}</span>
              <span className="text-xs text-smoke">{list.length || ""}</span>
            </Link>
            <div className="space-y-1.5">{list.map((a) => <ApptChip key={a.id} a={a} />)}</div>
          </div>
        );
      })}
    </div>
  );
}

function MonthView({ appts, start, month, link }: { appts: ApptRow[]; start: string; month: string; link: (o: Record<string, string>) => string }) {
  const days = Array.from({ length: 42 }, (_, i) => addDaysKey(start, i));
  const today = localDateKey();
  return (
    <div>
      <div className="mb-1 grid grid-cols-7 text-center text-xs text-smoke">{WEEKDAYS_SHORT.map((w) => <div key={w}>{w}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const list = appts.filter((a) => localDateKey(new Date(a.starts_at)) === d);
          const pend = list.filter((a) => a.status === "pending").length;
          return (
            <Link key={d} href={link({ view: "day", date: d })}
              className={cn("min-h-20 rounded-lg border p-1.5 text-xs hover:border-gold/50 md:min-h-28",
                d.startsWith(month) ? "bg-graphite/50" : "bg-transparent opacity-40", d === today ? "border-gold/60" : "border-white/5")}>
              <span className="font-semibold">{Number(d.slice(8))}</span>
              {list.length > 0 && (
                <span className="mt-1 block">
                  <span className="block text-bone/90">{list.length} atend.</span>
                  {pend > 0 && <span className="block text-amber-300">{pend} pendente{pend > 1 ? "s" : ""}</span>}
                  <span className="hidden md:block">{list.slice(0, 2).map((a) => <span key={a.id} className="block truncate text-smoke">{fmtTime(a.starts_at)} {a.customer?.name}</span>)}</span>
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
