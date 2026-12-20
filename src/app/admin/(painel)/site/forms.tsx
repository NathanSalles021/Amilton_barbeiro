"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { ImageInput } from "@/components/ui/image-input";
import { HOME_SECTIONS, type HomeSection, type ShopSettings } from "@/lib/types";
import { saveSiteAction } from "./actions";

type Urls = { logo: string | null; hero: string | null; about: string | null; cta: string | null };

function Block({ section, children, cols = true }: { section: string; children: React.ReactNode; cols?: boolean }) {
  return (
    <ActionForm action={saveSiteAction} className={cols ? "grid gap-4 sm:grid-cols-2" : "space-y-4"}>
      <input type="hidden" name="section" value={section} />
      {children}
      <div className="sm:col-span-2"><SubmitButton className="w-full sm:w-auto" pendingText="Publicando…">Salvar e publicar</SubmitButton></div>
    </ActionForm>
  );
}

const LINK_HINT = "Ex.: /agendar, #servicos, https://wa.me/55… ou tel:+55…";

export function HeroForm({ s, urls }: { s: ShopSettings; urls: Urls }) {
  return (
    <Block section="topo">
      <Field label="Selo acima do título" hint="Vazio = nome da barbearia"><Input name="tagline" defaultValue={s.tagline ?? ""} maxLength={60} /></Field>
      <Field label="Título principal" hint="Vazio = texto padrão"><Input name="headline" defaultValue={s.headline ?? ""} maxLength={80} /></Field>
      <Field label="Subtítulo" className="sm:col-span-2"><Textarea name="subheadline" defaultValue={s.subheadline ?? ""} maxLength={240} /></Field>
      <Field label="Botão principal: texto" hint="Vazio = “Agendar meu horário”"><Input name="hero_cta_label" defaultValue={s.hero_cta_label ?? ""} maxLength={40} /></Field>
      <Field label="Botão principal: link" hint={`Vazio = /agendar. ${LINK_HINT}`}><Input name="hero_cta_href" defaultValue={s.hero_cta_href ?? ""} maxLength={300} /></Field>
      <Field label="Segundo botão: texto" hint="Vazio = WhatsApp (se houver) ou “Ver serviços”"><Input name="hero_secondary_label" defaultValue={s.hero_secondary_label ?? ""} maxLength={40} /></Field>
      <Field label="Segundo botão: link"><Input name="hero_secondary_href" defaultValue={s.hero_secondary_href ?? ""} maxLength={300} /></Field>
      <ImageInput name="hero" label="Imagem principal (fundo do topo)" currentUrl={urls.hero} className="sm:col-span-2"
        hint="Foto horizontal de boa qualidade (mín. 1600 px de largura). É otimizada automaticamente." />
    </Block>
  );
}

export function SectionsForm({ s }: { s: ShopSettings }) {
  return (
    <Block section="secoes" cols={false}>
      <p className="text-sm text-smoke">Desmarque para esconder a seção da página inicial. Seções sem conteúdo (ex.: galeria vazia) já ficam ocultas sozinhas.</p>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {(Object.entries(HOME_SECTIONS) as [HomeSection, string][]).map(([k, label]) => (
          <Checkbox key={k} name="sections" value={k} label={label} defaultChecked={s.home_sections?.[k] !== false} />
        ))}
      </div>
    </Block>
  );
}

export function AboutForm({ s, urls }: { s: ShopSettings; urls: Urls }) {
  return (
    <Block section="sobre">
      <Field label="Texto de destaque" className="sm:col-span-2"><Textarea name="about_text" defaultValue={s.about_text ?? ""} maxLength={400} /></Field>
      <Field label="História da barbearia" className="sm:col-span-2"><Textarea name="history_text" rows={5} defaultValue={s.history_text ?? ""} maxLength={2000} /></Field>
      <Field label="Diferenciais" hint="Um por linha, até 8: Título | descrição. Vazio = diferenciais automáticos (fatos do próprio sistema)." className="sm:col-span-2">
        <Textarea name="differentials" rows={5} defaultValue={s.differentials.map((d) => `${d.title} | ${d.text}`).join("\n")} />
      </Field>
      <ImageInput name="about_image" label="Foto do espaço" currentUrl={urls.about} aspect="aspect-[4/5]" className="sm:col-span-2" />
    </Block>
  );
}

export function CallToActionForm({ s, urls }: { s: ShopSettings; urls: Urls }) {
  return (
    <Block section="chamada">
      <Field label="Título" hint="Vazio = “Sua cadeira está esperando”"><Input name="cta_title" defaultValue={s.cta_title ?? ""} maxLength={80} /></Field>
      <Field label="Texto" hint="Vazio = texto padrão"><Input name="cta_text" defaultValue={s.cta_text ?? ""} maxLength={240} /></Field>
      <ImageInput name="cta_background" label="Imagem de fundo (opcional)" currentUrl={urls.cta} className="sm:col-span-2"
        hint="Fica escurecida atrás do texto. Sem imagem, usa o fundo listrado da marca." />
    </Block>
  );
}

export function IdentityForm({ s, urls }: { s: ShopSettings; urls: Urls }) {
  return (
    <Block section="identidade">
      <ImageInput name="logo" label="Logotipo" currentUrl={urls.logo} aspect="aspect-[3/1]" hint="PNG ou WEBP com fundo transparente. Sem logo, o nome aparece escrito." />
      <Field label="Descrição para o Google (SEO)" hint="Até 160 caracteres"><Textarea name="seo_description" defaultValue={s.seo_description ?? ""} maxLength={160} /></Field>
    </Block>
  );
}

export function OpeningHoursForm({ s }: { s: ShopSettings }) {
  return (
    <Block section="horarios" cols={false}>
      <Field label="Horário de funcionamento (exibido no site)" hint="Um por linha: Seg a Sex | 09:00–19:00. Os horários de agendamento vêm do expediente de cada profissional.">
        <Textarea name="opening_hours" rows={5} defaultValue={s.opening_hours.map((h) => `${h.label} | ${h.value}`).join("\n")} />
      </Field>
    </Block>
  );
}
