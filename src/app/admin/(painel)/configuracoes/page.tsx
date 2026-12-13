import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, PageHeader } from "@/components/ui/card";
import { mediaUrl } from "@/lib/storage";
import type { ShopSettings } from "@/lib/types";
import { ContentForm, SettingsForm } from "./forms";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const staff = await requireStaff();
  if (!staff.can("settings.manage") && !staff.can("content.manage")) redirect("/admin?erro=permissao");
  const sb = await createClient();
  const { data } = await sb.from("shop_settings").select("*").single();
  const s = data as ShopSettings;
  return (
    <>
      <PageHeader title="Configurações" description="Informações exibidas no site, PIX e regras do agendamento." />
      <div className="grid gap-5 2xl:grid-cols-2">
        {staff.can("settings.manage") && <Card><SettingsForm s={s} /></Card>}
        {staff.can("content.manage") && <Card><ContentForm s={s} urls={{ logo: mediaUrl(s.logo_path), hero: mediaUrl(s.hero_image_path), about: mediaUrl(s.about_image_path) }} /></Card>}
      </div>
    </>
  );
}
