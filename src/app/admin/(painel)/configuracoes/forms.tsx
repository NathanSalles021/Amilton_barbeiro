"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { ShopSettings } from "@/lib/types";
import { saveContentAction, saveSettingsAction } from "./actions";

const fileCls = "block w-full min-h-11 text-sm text-smoke file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border-0 file:bg-steel file:px-4 file:text-bone desk:min-h-9 desk:file:min-h-9";

function H({ children }: { children: React.ReactNode }) {
  return <h3 className="sm:col-span-2 mt-4 border-b border-white/5 pb-2 font-display text-xl uppercase tracking-wide text-gold-light">{children}</h3>;
}

export function ContentForm({ s, urls }: { s: ShopSettings; urls: { logo: string | null; hero: string | null; about: string | null } }) {
  const img = (name: string, label: string, url: string | null) => (
    <Field label={label}>
      <input type="file" name={name} accept="image/jpeg,image/png,image/webp" className={fileCls} />
      {url && (
        <span className="mt-2 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="h-14 rounded-lg object-cover" />
          <Checkbox name={`remove_${name}`} label="Remover" />
        </span>
      )}
    </Field>
  );
  return (
    <ActionForm action={saveContentAction} className="grid gap-4 sm:grid-cols-2">
      <H>Textos da landing page</H>
      <Field label="Selo do topo" hint="Vazio = nome da barbearia"><Input name="tagline" defaultValue={s.tagline ?? ""} maxLength={60} /></Field>
      <Field label="Título principal" hint="Vazio = texto padrão"><Input name="headline" defaultValue={s.headline ?? ""} maxLength={80} /></Field>
      <Field label="Subtítulo" className="sm:col-span-2"><Textarea name="subheadline" defaultValue={s.subheadline ?? ""} maxLength={240} /></Field>
      <Field label="Sobre (destaque)" className="sm:col-span-2"><Textarea name="about_text" defaultValue={s.about_text ?? ""} maxLength={400} /></Field>
      <Field label="História" className="sm:col-span-2"><Textarea name="history_text" rows={5} defaultValue={s.history_text ?? ""} maxLength={2000} /></Field>
      <Field label="Diferenciais" hint="Um por linha: Título | descrição" className="sm:col-span-2">
        <Textarea name="differentials" rows={4} defaultValue={s.differentials.map((d) => `${d.title} | ${d.text}`).join("\n")} />
      </Field>
      <Field label="Horário de funcionamento (exibição)" hint="Um por linha: Seg a Sex | 09:00–19:00" className="sm:col-span-2">
        <Textarea name="opening_hours" rows={4} defaultValue={s.opening_hours.map((h) => `${h.label} | ${h.value}`).join("\n")} />
      </Field>
      <Field label="Descrição para Google (SEO)" className="sm:col-span-2"><Textarea name="seo_description" defaultValue={s.seo_description ?? ""} maxLength={160} /></Field>
      <H>Imagens</H>
      {img("logo", "Logotipo", urls.logo)}
      {img("hero", "Foto principal (hero)", urls.hero)}
      {img("about_image", "Foto do espaço (Sobre)", urls.about)}
      <div className="sm:col-span-2"><SubmitButton>Salvar conteúdo</SubmitButton></div>
    </ActionForm>
  );
}

export function SettingsForm({ s }: { s: ShopSettings }) {
  return (
    <ActionForm action={saveSettingsAction} className="grid gap-4 sm:grid-cols-2">
      <H>Contato e localização</H>
      <Field label="Nome da barbearia"><Input name="name" defaultValue={s.name} required /></Field>
      <Field label="WhatsApp (com DDD)"><Input name="whatsapp_phone" defaultValue={s.whatsapp_phone?.replace(/^55/, "") ?? ""} inputMode="tel" /></Field>
      <Field label="Endereço"><Input name="address_line" defaultValue={s.address_line ?? ""} /></Field>
      <Field label="Bairro / cidade"><Input name="city" defaultValue={s.city ?? ""} /></Field>
      <Field label="Link do Google Maps"><Input name="maps_url" type="url" defaultValue={s.maps_url ?? ""} /></Field>
      <Field label="Mapa incorporado" hint="Google Maps > Compartilhar > Incorporar um mapa (cole o código ou o link)"><Input name="maps_embed_url" defaultValue={s.maps_embed_url ?? ""} /></Field>
      <Field label="Instagram (URL)"><Input name="instagram_url" type="url" defaultValue={s.instagram_url ?? ""} /></Field>
      <Field label="Avaliações no Google (URL)"><Input name="google_reviews_url" type="url" defaultValue={s.google_reviews_url ?? ""} /></Field>

      <H>PIX</H>
      <Field label="Chave PIX" hint="Vazio = PIX antecipado desativado"><Input name="pix_key" defaultValue={s.pix_key ?? ""} /></Field>
      <Field label="Tipo da chave">
        <Select name="pix_key_type" defaultValue={s.pix_key_type ?? ""}>
          <option value="">—</option><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="email">E-mail</option><option value="phone">Telefone</option><option value="random">Aleatória</option>
        </Select>
      </Field>
      <Field label="Nome do recebedor"><Input name="pix_receiver_name" defaultValue={s.pix_receiver_name ?? ""} /></Field>
      <div className="flex items-end"><Checkbox name="pix_receipt_upload_enabled" label="Permitir envio de comprovante" defaultChecked={s.pix_receipt_upload_enabled} /></div>
      <Field label="Instruções de pagamento" className="sm:col-span-2"><Textarea name="pix_instructions" defaultValue={s.pix_instructions ?? ""} maxLength={400} /></Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-smoke">Formas de pagamento aceitas no site</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(PAYMENT_METHOD_LABEL).map(([k, v]) => <Checkbox key={k} name="accepted_payment_methods" value={k} label={v} defaultChecked={s.accepted_payment_methods.includes(k as never)} />)}
        </div>
      </fieldset>

      <H>Regras da agenda online</H>
      <Field label="Intervalo entre horários oferecidos (min)"><Input name="slot_interval_minutes" type="number" min={5} max={120} defaultValue={s.slot_interval_minutes} /></Field>
      <Field label="Antecedência mínima (min)"><Input name="min_advance_minutes" type="number" min={0} defaultValue={s.min_advance_minutes} /></Field>
      <Field label="Agenda aberta para os próximos (dias)"><Input name="max_advance_days" type="number" min={1} max={365} defaultValue={s.max_advance_days} /></Field>
      <Field label="Reter horário de pedidos pendentes por (min)" hint="0 = não reter: vários pedidos podem disputar o mesmo horário e só o primeiro aprovado fica"><Input name="pending_hold_minutes" type="number" min={0} defaultValue={s.pending_hold_minutes} /></Field>
      <Field label="Expirar pedidos não analisados após (horas)" hint="0 = só expira quando o horário passar"><Input name="pending_expire_hours" type="number" min={0} defaultValue={s.pending_expire_hours} /></Field>
      <Field label="Máx. pedidos pendentes por telefone"><Input name="max_pending_per_phone" type="number" min={1} max={10} defaultValue={s.max_pending_per_phone} /></Field>
      <Field label="Cliente pode cancelar até (horas antes)"><Input name="customer_cancel_min_hours" type="number" min={0} defaultValue={s.customer_cancel_min_hours} /></Field>
      <Field label="Lembrete (horas antes)" hint="0 = sem lembrete"><Input name="reminder_hours_before" type="number" min={0} defaultValue={s.reminder_hours_before} /></Field>
      <div className="sm:col-span-2"><SubmitButton>Salvar configurações</SubmitButton></div>
    </ActionForm>
  );
}
