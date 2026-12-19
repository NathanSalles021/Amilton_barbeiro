import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBarbers } from "@/lib/admin/queries";
import { Card, PageHeader } from "@/components/ui/card";
import { mediaUrl } from "@/lib/storage";
import type { Service } from "@/lib/types";
import { EditServiceForm } from "../forms";

export const metadata = { title: "Serviço" };

export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("services.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sb = await createClient();
  const [{ data: s }, barbers, { data: links }] = await Promise.all([
    sb.from("services").select("*").eq("id", id).maybeSingle(), listBarbers(),
    sb.from("barber_services").select("barber_id").eq("service_id", id),
  ]);
  if (!s) notFound();
  const svc = s as Service;
  return (
    <>
      <Link href="/admin/servicos" className="mb-2 -ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-smoke hover:text-bone"><ArrowLeft className="size-4" /> Serviços</Link>
      <PageHeader title={svc.name} />
      <Card className="max-w-3xl">
        <EditServiceForm s={svc} imageUrl={mediaUrl(svc.image_path)} barbers={barbers.map((b) => ({ id: b.id, name: b.name + (b.active ? "" : " (inativo)") }))} selected={(links ?? []).map((l) => l.barber_id)} />
      </Card>
    </>
  );
}
