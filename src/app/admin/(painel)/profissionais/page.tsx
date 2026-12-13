import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBarbers } from "@/lib/admin/queries";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { mediaUrl } from "@/lib/storage";
import { NewBarberForm } from "./forms";

export const metadata = { title: "Profissionais" };

export default async function BarbersPage() {
  const staff = await requireStaff();
  if (!staff.can("barbers.manage") && !staff.can("schedule.manage")) {
    const { redirect } = await import("next/navigation");
    redirect(staff.barberId ? `/admin/profissionais/${staff.barberId}` : "/admin");
  }
  const sb = await createClient();
  const [barbers, { data: hours }, { data: links }] = await Promise.all([
    listBarbers(),
    sb.from("working_hours").select("barber_id"),
    sb.from("barber_services").select("barber_id"),
  ]);
  return (
    <>
      <PageHeader title="Profissionais" description="Cada profissional tem agenda, horários e serviços próprios." />
      {staff.can("barbers.manage") && <Card className="mb-5"><NewBarberForm /></Card>}
      {barbers.length === 0 ? <EmptyState title="Nenhum profissional" /> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {barbers.map((b) => {
            const photo = mediaUrl(b.photo_path);
            const h = (hours ?? []).filter((x) => x.barber_id === b.id).length;
            const s = (links ?? []).filter((x) => x.barber_id === b.id).length;
            return (
              <li key={b.id}>
                <Link href={`/admin/profissionais/${b.id}`} className="flex items-center gap-3 rounded-2xl border border-white/5 bg-graphite/70 p-4 hover:border-gold/40">
                  {photo
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={photo} alt="" className="size-14 rounded-xl object-cover" />
                    : <div className="grid size-14 place-items-center rounded-xl bg-steel font-display text-2xl text-gold/70">{b.name[0]}</div>}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-semibold">{b.name} {!b.active && <Badge className="bg-zinc-500/15 text-zinc-300 ring-zinc-500/30">Inativo</Badge>}</p>
                    <p className="text-xs text-smoke">{s} serviços · {h ? `${h} faixas de horário` : <span className="text-amber-300">sem horários definidos</span>}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
