import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { listServices } from "@/lib/admin/queries";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { Collapsible } from "@/components/ui/collapsible";
import { ChevronRight, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { money } from "@/lib/format";
import { NewServiceForm } from "./forms";

export const metadata = { title: "Serviços" };

export default async function ServicesPage() {
  await requireStaff("services.manage");
  const services = await listServices();
  return (
    <>
      <PageHeader title="Serviços" description="Preço, duração, intervalo e profissionais de cada serviço." />
      <Collapsible title="Cadastrar serviço" className="mb-4"><NewServiceForm /></Collapsible>
      {services.length === 0 ? <EmptyState title="Nenhum serviço cadastrado" /> : (
        <>
        {/* Celular: cards */}
        <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/5 bg-graphite/70 md:hidden">
          {services.map((s) => (
            <li key={s.id}>
              <Link href={`/admin/servicos/${s.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 transition hover:bg-white/[0.03]">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{s.name}</span>
                    {!s.active && <Badge className="bg-zinc-500/15 text-zinc-300 ring-zinc-500/30">Inativo</Badge>}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-smoke"><Clock className="size-3.5" aria-hidden /> {s.duration_minutes} min · intervalo {s.buffer_minutes} min</span>
                </span>
                <span className="shrink-0 font-display text-xl text-gold-light">{money(s.price_cents)}</span>
                <ChevronRight className="size-5 shrink-0 text-smoke" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-2xl border border-white/5 md:block">
          <table className="w-full text-sm">
            <thead className="bg-graphite text-left text-xs uppercase tracking-wider text-smoke">
              <tr><th className="px-4 py-3">Serviço</th><th className="px-4">Preço</th><th className="px-4">Duração</th><th className="px-4">Intervalo</th><th className="px-4">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {services.map((s) => (
                <tr key={s.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3"><Link href={`/admin/servicos/${s.id}`} className="font-medium hover:text-gold-light">{s.name}</Link></td>
                  <td className="px-4">{money(s.price_cents)}</td><td className="px-4">{s.duration_minutes} min</td><td className="px-4">{s.buffer_minutes} min</td>
                  <td className="px-4">{s.active ? <Badge className="bg-emerald-500/15 text-emerald-300 ring-emerald-500/30">Ativo</Badge> : <Badge className="bg-zinc-500/15 text-zinc-300 ring-zinc-500/30">Inativo</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </>
  );
}
