import Link from "next/link";
import { ChevronRight, Clock } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listServices } from "@/lib/admin/queries";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { Collapsible } from "@/components/ui/collapsible";
import { ActiveToggle, OrderButtons } from "@/components/admin/order-buttons";
import { mediaUrl } from "@/lib/storage";
import { money } from "@/lib/format";
import { NewServiceForm } from "./forms";
import { moveServiceAction, toggleServiceAction } from "./actions";

export const metadata = { title: "Serviços" };

export default async function ServicesPage() {
  await requireStaff("services.manage");
  const sb = await createClient();
  const [services, { data: links }] = await Promise.all([listServices(), sb.from("barber_services").select("service_id")]);
  const pros = (id: string) => (links ?? []).filter((l) => l.service_id === id).length;
  const active = services.filter((s) => s.active).length;
  return (
    <>
      <PageHeader title="Serviços e preços" description={`${active} de ${services.length} ativos. A ordem abaixo é a mesma do site e do agendamento.`} />
      <Collapsible title="Cadastrar serviço" className="mb-4"><NewServiceForm /></Collapsible>
      {services.length === 0 ? <EmptyState title="Nenhum serviço cadastrado" text="Cadastre o primeiro serviço acima." /> : (
        <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/5 bg-graphite/70">
          {services.map((s, i) => {
            const img = mediaUrl(s.image_path);
            const n = pros(s.id);
            return (
              <li key={s.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3 sm:flex-nowrap sm:px-4 ${s.active ? "" : "bg-black/20"}`}>
                <Link href={`/admin/servicos/${s.id}`} className="flex min-h-14 min-w-0 flex-1 basis-full items-center gap-3 rounded-lg transition hover:text-gold-light sm:basis-auto">
                  {img
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={img} alt="" className={`size-12 shrink-0 rounded-lg object-cover ${s.active ? "" : "opacity-50 grayscale"}`} />
                    : <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-steel font-display text-xl text-gold/70" aria-hidden>{s.name[0]}</span>}
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-medium ${s.active ? "" : "text-smoke line-through decoration-white/20"}`}>{s.name}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-smoke">
                      <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden /> {s.duration_minutes} min</span>
                      <span>· {n ? `${n} profissional(is)` : <span className="text-amber-300">sem profissional</span>}</span>
                    </span>
                  </span>
                  <span className="shrink-0 font-display text-xl text-gold-light">{money(s.price_cents)}</span>
                  <ChevronRight className="size-5 shrink-0 text-smoke" aria-hidden />
                </Link>
                <div className="flex w-full items-center justify-between gap-2 border-t border-white/5 pt-2 sm:w-auto sm:border-0 sm:pt-0">
                  <ActiveToggle id={s.id} active={s.active} action={toggleServiceAction} label={`o serviço "${s.name}"`} />
                  <OrderButtons id={s.id} action={moveServiceAction} first={i === 0} last={i === services.length - 1} label={s.name} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
