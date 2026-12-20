import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, PageHeader } from "@/components/ui/card";
import type { ShopSettings } from "@/lib/types";
import { SettingsForm } from "./forms";

export const metadata = { title: "Informações da barbearia" };

export default async function SettingsPage() {
  const staff = await requireStaff();
  if (!staff.can("settings.manage")) redirect(staff.can("content.manage") ? "/admin/site" : "/admin?erro=permissao");
  const sb = await createClient();
  const { data } = await sb.from("shop_settings").select("*").single();
  return (
    <>
      <PageHeader title="Informações da barbearia" description="Nome, contato, endereço, redes sociais, PIX e regras do agendamento online." />
      <Card className="max-w-4xl"><SettingsForm s={data as ShopSettings} /></Card>
      <p className="mt-6 text-sm text-smoke">Textos, imagens, logotipo, botões e horário de funcionamento ficam em <Link href="/admin/site" className="text-gold-light underline">Personalização do site</Link>.</p>
    </>
  );
}
