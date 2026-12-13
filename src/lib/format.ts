import { TZDate } from "@date-fns/tz";
import type { AppointmentStatus, BlockKind, PaymentMethod, PaymentStatus } from "./types";

export const TZ = "America/Sao_Paulo";

export const money = (cents: number | null | undefined) =>
  ((cents ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ...opts });
export const fmtTime = (iso: string | Date) => fmt({ hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const fmtDate = (iso: string | Date) => fmt({ day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
export const fmtDateLong = (iso: string | Date) =>
  fmt({ weekday: "long", day: "2-digit", month: "long" }).format(new Date(iso));
export const fmtDateTime = (iso: string | Date) => `${fmtDate(iso)} às ${fmtTime(iso)}`;

/** Data (YYYY-MM-DD) no fuso da barbearia. */
export function localDateKey(d: Date = new Date()): string {
  const p = fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g("year")}-${g("month")}-${g("day")}`;
}

/** Converte data + hora locais de São Paulo em ISO UTC. */
export function localToIso(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new TZDate(y, m - 1, d, hh, mm, 0, TZ).toISOString();
}

/** "2026-12-15T13:40" (input datetime-local) no fuso de SP para ISO. */
export function datetimeLocalToIso(v: string): string {
  const [date, time] = v.split("T");
  return localToIso(date, time);
}
export function isoToDatetimeLocal(iso: string): string {
  return `${localDateKey(new Date(iso))}T${fmtTime(iso)}`;
}

export function addDaysKey(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
export function weekdayOfKey(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const phoneDisplay = (p: string | null | undefined) => {
  if (!p) return "";
  const d = p.replace(/\D/g, "").replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return p;
};
export const waLink = (phone: string, text?: string) =>
  `https://wa.me/${phone.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const WEEKDAYS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
export const WEEKDAYS_SHORT = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  pending: "Pendente de aprovação",
  confirmed: "Confirmado",
  rejected: "Recusado",
  cancelled: "Cancelado",
  completed: "Concluído",
  no_show: "Não compareceu",
  expired: "Expirado",
};
export const STATUS_TONE: Record<AppointmentStatus, string> = {
  pending: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  confirmed: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  rejected: "bg-red-500/15 text-red-300 ring-red-500/30",
  cancelled: "bg-zinc-500/15 text-zinc-300 ring-zinc-500/30",
  completed: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  no_show: "bg-orange-500/15 text-orange-300 ring-orange-500/30",
  expired: "bg-zinc-600/15 text-zinc-400 ring-zinc-600/30",
};
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  pix: "PIX antecipado",
  cash: "Dinheiro",
  debit_card: "Cartão de débito",
  credit_card: "Cartão de crédito",
  pix_in_person: "PIX na barbearia",
};
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Pendente",
  in_review: "Em análise",
  confirmed: "Confirmado",
  rejected: "Recusado",
  cancelled: "Cancelado",
};
export const PAYMENT_STATUS_TONE: Record<PaymentStatus, string> = {
  pending: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  in_review: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  confirmed: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  rejected: "bg-red-500/15 text-red-300 ring-red-500/30",
  cancelled: "bg-zinc-500/15 text-zinc-300 ring-zinc-500/30",
};
export const BLOCK_LABEL: Record<BlockKind, string> = {
  day_off: "Folga", vacation: "Férias", holiday: "Feriado", manual: "Bloqueio",
};
export const PERMISSION_LABEL: Record<string, string> = {
  "appointments.manage": "Gerenciar agendamentos e aprovações",
  "customers.manage": "Gerenciar clientes",
  "barbers.manage": "Gerenciar profissionais",
  "services.manage": "Gerenciar serviços",
  "schedule.manage": "Gerenciar horários, folgas e bloqueios",
  "finance.view": "Ver financeiro",
  "finance.manage": "Confirmar e alterar pagamentos",
  "reports.view": "Ver dashboard e relatórios gerais",
  "settings.manage": "Alterar configurações da barbearia",
  "content.manage": "Gerenciar galeria, avaliações e textos do site",
  "coupons.manage": "Gerenciar cupons de desconto",
};
