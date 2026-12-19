import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { Collapsible } from "@/components/ui/collapsible";
import { compactInputCls } from "@/components/ui/field";
import { ChevronRight, Search } from "lucide-react";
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
      {staff.can("customers.manage") && <Collapsible title="Cadastrar cliente" className="mb-4"><NewCustomerForm /></Collapsible>}
      <form className="mb-4 flex gap-2" action="/admin/clientes" role="search">
        <label className="sr-only" htmlFor="busca-cliente">Buscar cliente</label>
        <input id="busca-cliente" name="q" type="search" defaultValue={q} placeholder="Nome ou telefone" className={`${compactInputCls} w-full min-w-0 sm:max-w-sm`} />
        <button className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-steel px-4 text-sm font-medium desk:min-h-9"><Search className="size-4" aria-hidden /> Buscar</button>
      </form>
      {!data?.length ? <EmptyState title="Nenhum cliente encontrado" /> : (
        <>
        {/* Celular: cards */}
        <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/5 bg-graphite/70 md:hidden">
          {data.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/clientes/${c.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 transition hover:bg-white/[0.03]">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold/15 font-display text-lg text-gold-light" aria-hidden>{c.name.slice(0, 1)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="block truncate text-xs text-smoke">
                    {phoneDisplay(c.phone)} · {c.visits} visita{c.visits === 1 ? "" : "s"}{c.no_shows ? <span className="text-orange-300"> · {c.no_shows} falta(s)</span> : ""}
                  </span>
                  <span className="block truncate text-xs text-smoke">
                    Último: {c.last_visit ? fmtDate(c.last_visit) : "—"}{c.next_visit ? ` · Próximo: ${fmtDate(c.next_visit)}` : ""}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-smoke" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-2xl border border-white/5 md:block">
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
        </>
      )}
      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between gap-2 text-sm sm:justify-start" aria-label="Paginação">
          {page > 1 ? <Link className="inline-flex min-h-11 items-center rounded-lg bg-steel px-4" href={`?q=${encodeURIComponent(q)}&p=${page - 1}`}>Anterior</Link> : <span />}
          <span className="px-2 text-smoke">Página {page} de {pages}</span>
          {page < pages ? <Link className="inline-flex min-h-11 items-center rounded-lg bg-steel px-4" href={`?q=${encodeURIComponent(q)}&p=${page + 1}`}>Próxima</Link> : <span />}
        </nav>
      )}
    </>
  );
}
