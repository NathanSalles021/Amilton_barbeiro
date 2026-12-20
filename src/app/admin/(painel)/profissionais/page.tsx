import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBarbers } from "@/lib/admin/queries";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { Collapsible } from "@/components/ui/collapsible";
import { ActiveToggle, OrderButtons } from "@/components/admin/order-buttons";
import { mediaUrl } from "@/lib/storage";
import { NewBarberForm } from "./forms";
import { moveBarberAction, toggleBarberAction } from "./actions";

export const metadata = { title: "Profissionais" };

export default async function BarbersPage() {
  const staff = await requireStaff();
  if (!staff.can("barbers.manage") && !staff.can("schedule.manage")) {
    redirect(staff.barberId ? `/admin/profissionais/${staff.barberId}` : "/admin");
  }
  const canManage = staff.can("barbers.manage");
  const sb = await createClient();
  const [barbers, { data: hours }, { data: links }] = await Promise.all([
    listBarbers(),
    sb.from("working_hours").select("barber_id"),
    sb.from("barber_services").select("barber_id"),
  ]);
  return (
    <>
      <PageHeader title="Profissionais" description="Cada profissional tem agenda, horários e serviços próprios. A ordem abaixo é a mesma do site." />
      {canManage && <Collapsible title="Cadastrar profissional" className="mb-4"><NewBarberForm /></Collapsible>}
      {barbers.length === 0 ? <EmptyState title="Nenhum profissional" text="Cadastre o primeiro profissional acima." /> : (
        <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/5 bg-graphite/70">
          {barbers.map((b, i) => {
            const photo = mediaUrl(b.photo_path);
            const h = (hours ?? []).filter((x) => x.barber_id === b.id).length;
            const s = (links ?? []).filter((x) => x.barber_id === b.id).length;
            const ready = h > 0 && s > 0;
            return (
              <li key={b.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3 sm:flex-nowrap sm:px-4 ${b.active ? "" : "bg-black/20"}`}>
                <Link href={`/admin/profissionais/${b.id}`} className="flex min-h-14 min-w-0 flex-1 basis-full items-center gap-3 rounded-lg transition hover:text-gold-light sm:basis-auto">
                  {photo
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={photo} alt="" className={`size-14 shrink-0 rounded-xl object-cover ${b.active ? "" : "opacity-50 grayscale"}`} />
                    : <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-steel font-display text-2xl text-gold/70" aria-hidden>{b.name[0]}</span>}
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-semibold ${b.active ? "" : "text-smoke"}`}>{b.name}</span>
                    <span className="block text-xs text-smoke">
                      {s} serviço(s) · {h ? `${h} faixa(s) de horário` : "sem horários"}
                      {b.active && !ready && <span className="block text-amber-300">Ainda não aparece no agendamento: defina {!s ? "serviços" : ""}{!s && !h ? " e " : ""}{!h ? "horários" : ""}.</span>}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-smoke" aria-hidden />
                </Link>
                {canManage && (
                  <div className="flex w-full items-center justify-between gap-2 border-t border-white/5 pt-2 sm:w-auto sm:border-0 sm:pt-0">
                    <ActiveToggle id={b.id} active={b.active} action={toggleBarberAction} label={b.name} />
                    <OrderButtons id={b.id} action={moveBarberAction} first={i === 0} last={i === barbers.length - 1} label={b.name} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
