import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBarbers } from "@/lib/admin/queries";
import { Card, PageHeader } from "@/components/ui/card";
import { BlocksForm } from "../profissionais/forms";
import { localDateKey, localToIso } from "@/lib/format";

export const metadata = { title: "Folgas e feriados" };

export default async function BlocksPage() {
  await requireStaff("schedule.manage");
  const sb = await createClient();
  const [barbers, { data }] = await Promise.all([
    listBarbers(),
    sb.from("schedule_blocks").select("id, kind, starts_at, ends_at, reason, barber:barbers(name)")
      .gte("ends_at", localToIso(localDateKey(), "00:00")).order("starts_at"),
  ]);
  const items = (data ?? []).map((b) => {
    const br = Array.isArray(b.barber) ? b.barber[0] : b.barber;
    return { ...b, barber_name: br?.name ?? null };
  });
  return (
    <>
      <PageHeader title="Folgas, férias e feriados" description="Bloqueios futuros de toda a barbearia ou de um profissional. Horários bloqueados somem do agendamento online." />
      <Card><BlocksForm barberId={null} items={items as never} barbers={barbers.map((b) => ({ id: b.id, name: b.name }))} /></Card>
    </>
  );
}
