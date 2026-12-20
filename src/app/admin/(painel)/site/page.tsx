import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { Collapsible } from "@/components/ui/collapsible";
import { mediaUrl } from "@/lib/storage";
import type { ShopSettings } from "@/lib/types";
import { AboutForm, CallToActionForm, HeroForm, IdentityForm, OpeningHoursForm, SectionsForm } from "./forms";

export const metadata = { title: "Personalização do site" };

export default async function SitePage() {
  await requireStaff("content.manage");
  const sb = await createClient();
  const { data } = await sb.from("shop_settings").select("*").single();
  const s = data as ShopSettings;
  const urls = { logo: mediaUrl(s.logo_path), hero: mediaUrl(s.hero_image_path), about: mediaUrl(s.about_image_path), cta: mediaUrl(s.cta_background_path) };
  return (
    <>
      <PageHeader title="Personalização do site" description="Textos, imagens, botões e seções da página inicial. Ao salvar, o site é atualizado na hora."
        actions={<ButtonLink href="/" target="_blank" rel="noopener" variant="outline" size="sm"><ExternalLink className="size-4" /> Ver site</ButtonLink>} />
      <div className="space-y-3">
        <Collapsible title="Topo da página (título, botões e imagem principal)" defaultOpen><HeroForm s={s} urls={urls} /></Collapsible>
        <Collapsible title="Seções exibidas"><SectionsForm s={s} /></Collapsible>
        <Collapsible title="Sobre a barbearia e diferenciais"><AboutForm s={s} urls={urls} /></Collapsible>
        <Collapsible title="Chamada final para agendar"><CallToActionForm s={s} urls={urls} /></Collapsible>
        <Collapsible title="Horário de funcionamento"><OpeningHoursForm s={s} /></Collapsible>
        <Collapsible title="Logotipo e Google"><IdentityForm s={s} urls={urls} /></Collapsible>
      </div>
      <p className="mt-6 text-sm text-smoke">Contato, endereço, redes sociais e links ficam em <Link href="/admin/configuracoes" className="text-gold-light underline">Informações da barbearia</Link>. Serviços, profissionais e galeria têm páginas próprias.</p>
    </>
  );
}
