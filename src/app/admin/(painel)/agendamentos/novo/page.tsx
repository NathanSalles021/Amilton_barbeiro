import { requireStaff } from "@/lib/auth";
import { listBarbers, listServices } from "@/lib/admin/queries";
import { Card, PageHeader } from "@/components/ui/card";
import { NewAppointmentForm } from "./form";

export const metadata = { title: "Novo agendamento" };

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ date?: string; barber?: string }> }) {
  await requireStaff("appointments.manage");
  const sp = await searchParams;
  const [barbers, services] = await Promise.all([listBarbers(true), listServices(true)]);
  return (
    <>
      <PageHeader title="Novo agendamento" description="Agendamentos criados pela equipe entram confirmados. A disponibilidade é validada no servidor." />
      <Card className="max-w-2xl">
        <NewAppointmentForm barbers={barbers.map((b) => ({ id: b.id, name: b.name }))}
          services={services.map((s) => ({ id: s.id, name: s.name, duration: s.duration_minutes, price: s.price_cents }))}
          defaultDate={sp.date} defaultBarber={sp.barber} />
      </Card>
    </>
  );
}
