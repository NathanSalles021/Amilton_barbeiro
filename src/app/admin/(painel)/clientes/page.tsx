import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { fmtDate, phoneDisplay } from "@/lib/format";
import { NewCustomerForm } from "./forms";

export const metadata = { title: "Clientes" };
const PAGE = 50;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; p?: string }> }) {
  const staff = await requireStaff();
  const { q = "", p = "1" } = await searchParams;
  const page = Math.max(1, Number(p) || 1);
  const sb = await createClient();
  let query = sb.from("customer_overview").select("id, name, phone, visits, last_visit, no_shows, next_visit", { count: "exact" })
    .order("name").range((page - 1) * PAGE, page * PAGE - 1);
  const term = q.trim().replace(/[%,()]/g, "");
  if (term) {
    const digits = term.replace(/\D/g, "");
    query = digits.length >= 4 ? query.ilike("phone", `%${digits}%`) : query.ilike("name", `%${term}%`);
  }
  const { data, count } = await query;
  const pages = Math.ceil((count ?? 0) / PAGE);
  return (
    <>
      <PageHeader title={staff.can("customers.manage") || staff.can("appointments.manage") ? "Clientes" : "Meus clientes"} description={`${count ?? 0} clientes`} />
      {staff.can("customers.manage") && <Card className="mb-5"><NewCustomerForm /></Card>}
      <form className="mb-4 flex gap-2" action="/admin/clientes">
        <input name="q" defaultValue={q} placeholder="Buscar por nome ou telefone" className="w-full max-w-sm rounded-lg border border-steel bg-coal px-3 py-2 text-sm" />
        <button className="rounded-lg bg-steel px-3 text-sm">Buscar</button>
      </form>
      {!data?.length ? <EmptyState title="Nenhum cliente encontrado" /> : (
        <div className="overflow-x-auto rounded-2xl border border-white/5">
          <table className="w-full text-sm">
            <thead className="bg-graphite text-left text-xs uppercase tracking-wider text-smoke">
              <tr><th className="px-4 py-3">Nome</th><th className="px-4">Telefone</th><th className="px-4 text-right">Visitas</th><th className="px-4">Último atendimento</th><th className="px-4">Próximo</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.map((c) => (
                <tr key={c.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3"><Link href={`/admin/clientes/${c.id}`} className="font-medium hover:text-gold-light">{c.name}</Link></td>
                  <td className="px-4">{phoneDisplay(c.phone)}</td>
                  <td className="px-4 text-right">{c.visits}{c.no_shows ? <span className="text-orange-300"> · {c.no_shows} falta(s)</span> : ""}</td>
                  <td className="px-4">{c.last_visit ? fmtDate(c.last_visit) : "—"}</td>
                  <td className="px-4">{c.next_visit ? fmtDate(c.next_visit) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav className="mt-4 flex gap-2 text-sm">
          {page > 1 && <Link className="rounded-lg bg-steel px-3 py-1.5" href={`?q=${encodeURIComponent(q)}&p=${page - 1}`}>Anterior</Link>}
          <span className="px-2 py-1.5 text-smoke">Página {page} de {pages}</span>
          {page < pages && <Link className="rounded-lg bg-steel px-3 py-1.5" href={`?q=${encodeURIComponent(q)}&p=${page + 1}`}>Próxima</Link>}
        </nav>
      )}
    </>
  );
}
