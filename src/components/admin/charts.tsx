"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "@/lib/format";

const GOLD = "#c9a45c";
const AXIS = { fontSize: 12, fill: "#8c8d93" };

function Tip({ active, payload, label, fmt }: { active?: boolean; payload?: { value: number }[]; label?: string; fmt: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-white/10 bg-coal px-3 py-2 text-xs shadow-xl">
      <p className="text-smoke">{label}</p>
      <p className="font-semibold text-bone">{fmt(payload[0].value)}</p>
    </div>
  );
}

/** Receita diária (somente pagamentos confirmados). Série única: sem legenda. */
export function RevenueChart({ data }: { data: { label: string; cents: number }[] }) {
  return (
    <div className="h-56 sm:h-64" role="img" aria-label="Receita confirmada por dia">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#ffffff10" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={14} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={58} tickFormatter={(v) => money(v).replace(",00", "")} />
          <Tooltip cursor={{ fill: "#ffffff08" }} content={<Tip fmt={money} />} />
          <Bar dataKey="cents" fill={GOLD} radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Serviços mais procurados (barras horizontais, série única). */
export function TopServicesChart({ data }: { data: { name: string; count: number }[] }) {
  return (
    <div style={{ height: Math.max(160, data.length * 34) }} role="img" aria-label="Serviços mais procurados">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="name" tick={{ ...AXIS, fill: "#f4f1ea" }} width={118} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "#ffffff08" }} content={<Tip fmt={(v) => `${v} agendamento${v === 1 ? "" : "s"}`} />} />
          <Bar dataKey="count" fill={GOLD} radius={[0, 4, 4, 0]} maxBarSize={20} label={{ position: "right", fill: "#f4f1ea", fontSize: 12 }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
