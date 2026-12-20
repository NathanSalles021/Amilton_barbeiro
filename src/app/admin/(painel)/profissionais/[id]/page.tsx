import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listServices } from "@/lib/admin/queries";
import { Card, PageHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { mediaUrl } from "@/lib/storage";
import type { Barber } from "@/lib/types";
import { BarberProfileForm, BarberServicesForm, BlocksForm, HoursForm, OverridesForm } from "../forms";
import { localDateKey, localToIso } from "@/lib/format";
import { AddGalleryForm } from "../../conteudo/forms";

export const metadata = { title: "Profissional" };

export default async function BarberPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const canManage = staff.can("barbers.manage");
  const canSchedule = staff.can("schedule.manage");
  if (!canManage && !canSchedule && staff.barberId !== id) redirect("/admin?erro=permissao");

  const sb = await createClient();
  const today = localDateKey();
  const canContent = staff.can("content.manage");
  const [{ data: b }, services, { data: links }, { data: hours }, { data: overrides }, { data: blocks }, { data: users }, { data: photos }] = await Promise.all([
    sb.from("barbers").select("*").eq("id", id).maybeSingle(),
    listServices(),
    sb.from("barber_services").select("service_id").eq("barber_id", id),
    sb.from("working_hours").select("weekday, start_time, end_time").eq("barber_id", id).order("start_time"),
    sb.from("schedule_overrides").select("id, date, start_time, end_time, note").eq("barber_id", id).gte("date", today).order("date"),
    sb.from("schedule_blocks").select("id, kind, starts_at, ends_at, reason").eq("barber_id", id).gte("ends_at", localToIso(today, "00:00")).order("starts_at"),
    canManage ? sb.from("profiles").select("id, full_name").eq("role", "barber").eq("active", true) : Promise.resolve({ data: [] }),
    canContent ? sb.from("gallery_images").select("id, image_path, caption, published").eq("barber_id", id).order("display_order") : Promise.resolve({ data: [] }),
  ]);
  if (!b) notFound();
  const barber = b as Barber;
  const byDay = Array.from({ length: 7 }, (_, d) => (hours ?? []).filter((h) => h.weekday === d).map((h) => `${h.start_time.slice(0, 5)}-${h.end_time.slice(0, 5)}`).join(", "));

  return (
    <>
      {(canManage || canSchedule) && <Link href="/admin/profissionais" className="mb-2 -ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-smoke hover:text-bone"><ArrowLeft className="size-4" /> Profissionais</Link>}
      <PageHeader title={barber.name} actions={<ButtonLink href={`/admin?barbeiro=${id}`} variant="outline" size="sm">Ver desempenho</ButtonLink>} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card><h2 className="mb-4 font-semibold">Perfil</h2>
          <BarberProfileForm b={{ ...barber, photo_url: mediaUrl(barber.photo_path) }} canManage={canManage} users={(users ?? []) as { id: string; full_name: string }[]} />
        </Card>
        <div className="space-y-5">
          {canManage && (
            <Card><h2 className="mb-4 font-semibold">Serviços que realiza</h2>
              <BarberServicesForm id={id} services={services.map((s) => ({ id: s.id, name: s.name + (s.active ? "" : " (inativo)") }))} selected={(links ?? []).map((l) => l.service_id)} />
            </Card>
          )}
          {canSchedule ? (
            <Card><h2 className="mb-4 font-semibold">Expediente semanal</h2><HoursForm id={id} byDay={byDay} /></Card>
          ) : (
            <Card><h2 className="mb-2 font-semibold">Expediente semanal</h2>
              <ul className="text-sm">{byDay.map((v, d) => <li key={d}>{["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][d]}: {v || "Folga"}</li>)}</ul>
            </Card>
          )}
        </div>
        {canSchedule && (
          <>
            <Card><h2 className="mb-4 font-semibold">Folgas, férias e bloqueios</h2><BlocksForm barberId={id} items={(blocks ?? []) as never} /></Card>
            <Card><h2 className="mb-4 font-semibold">Horários excepcionais</h2><OverridesForm id={id} items={overrides ?? []} /></Card>
          </>
        )}
        {canContent && (
          <Card className="xl:col-span-2">
            <h2 className="font-semibold">Fotos de trabalho</h2>
            <p className="mb-4 text-sm text-smoke">Aparecem na galeria do site e no cartão de {barber.name}. Edite, ordene ou oculte em <Link href="/admin/conteudo" className="text-gold-light underline">Galeria</Link>.</p>
            {(photos ?? []).length > 0 && (
              <ul className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
                {(photos ?? []).map((p) => (
                  <li key={p.id} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mediaUrl(p.image_path)!} alt={p.caption ?? ""} className={`aspect-square w-full rounded-lg object-cover ${p.published ? "" : "opacity-50"}`} />
                    {!p.published && <span className="absolute left-1 top-1 rounded bg-amber-400 px-1.5 text-xs font-semibold text-ink">Rascunho</span>}
                  </li>
                ))}
              </ul>
            )}
            <AddGalleryForm barbers={[]} fixedBarberId={id} />
          </Card>
        )}
      </div>
    </>
  );
}
