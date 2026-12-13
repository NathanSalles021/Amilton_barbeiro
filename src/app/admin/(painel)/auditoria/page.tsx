import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Histórico de alterações" };
const ENTITY: Record<string, string> = {
  appointments: "Agendamento", payments: "Pagamento", customers: "Cliente", barbers: "Profissional", services: "Serviço",
  barber_services: "Serviço x profissional", working_hours: "Expediente", schedule_blocks: "Bloqueio", schedule_overrides: "Horário excepcional",
  shop_settings: "Configurações", profiles: "Usuário", admin_permissions: "Permissão", gallery_images: "Galeria", reviews: "Avaliação", payment_receipts: "Comprovante",
};
const ACTION: Record<string, string> = { insert: "criou", update: "alterou", delete: "excluiu" };

function diff(o: Record<string, unknown> | null, n: Record<string, unknown> | null) {
  if (!o || !n) return null;
  return Object.keys(n).filter((k) => !["updated_at"].includes(k) && JSON.stringify(o[k]) !== JSON.stringify(n[k]))
    .map((k) => `${k}: ${JSON.stringify(o[k])} → ${JSON.stringify(n[k])}`).slice(0, 6);
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ entidade?: string; p?: string }> }) {
  const staff = await requireStaff();
  if (staff.role !== "owner") redirect("/admin?erro=permissao");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.p) || 1);
  const sb = await createClient();
  let q = sb.from("audit_log").select("*").order("created_at", { ascending: false }).range((page - 1) * 100, page * 100 - 1);
  if (sp.entidade && sp.entidade in ENTITY) q = q.eq("entity", sp.entidade);
  const [{ data }, { data: people }] = await Promise.all([q, sb.from("profiles").select("id, full_name")]);
  const who = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  return (
    <>
      <PageHeader title="Histórico de alterações" description="Registro automático de todas as alterações relevantes, com autor e horário." />
      <form className="mb-4 flex gap-2 text-sm" action="/admin/auditoria">
        <select name="entidade" defaultValue={sp.entidade ?? ""} className="rounded-lg border border-steel bg-coal px-2 py-1.5"><option value="">Tudo</option>{Object.entries(ENTITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="rounded-lg bg-steel px-3">Filtrar</button>
      </form>
      {!data?.length ? <EmptyState title="Sem registros" /> : (
        <ul className="divide-y divide-white/5 rounded-2xl border border-white/5 bg-graphite/50 text-sm">
          {data.map((r) => {
            const d = r.action === "update" ? diff(r.old_data, r.new_data) : null;
            return (
              <li key={r.id} className="px-4 py-3">
                <p><span className="text-smoke">{fmtDateTime(r.created_at)}</span> · <strong>{r.actor_id ? (who.get(r.actor_id) ?? "Usuário removido") : "Cliente / sistema"}</strong> {ACTION[r.action] ?? r.action} <strong>{ENTITY[r.entity] ?? r.entity}</strong>
                  {r.entity === "appointments" && r.entity_id && <> · <Link className="underline" href={`/admin/agendamentos/${r.entity_id}`}>abrir</Link></>}</p>
                {d && d.length > 0 && <p className="mt-1 break-all font-mono text-xs text-smoke">{d.join(" · ")}</p>}
              </li>
            );
          })}
        </ul>
      )}
      <nav className="mt-4 flex gap-2 text-sm">
        {page > 1 && <Link className="rounded-lg bg-steel px-3 py-1.5" href={`?entidade=${sp.entidade ?? ""}&p=${page - 1}`}>Anterior</Link>}
        {data?.length === 100 && <Link className="rounded-lg bg-steel px-3 py-1.5" href={`?entidade=${sp.entidade ?? ""}&p=${page + 1}`}>Próxima</Link>}
      </nav>
    </>
  );
}
