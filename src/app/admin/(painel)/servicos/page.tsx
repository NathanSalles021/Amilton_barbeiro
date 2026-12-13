import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { listServices } from "@/lib/admin/queries";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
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
      <Card className="mb-5"><NewServiceForm /></Card>
      {services.length === 0 ? <EmptyState title="Nenhum serviço cadastrado" /> : (
        <div className="overflow-x-auto rounded-2xl border border-white/5">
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
      )}
    </>
  );
}
