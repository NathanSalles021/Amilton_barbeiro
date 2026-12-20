"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { ImageInput } from "@/components/ui/image-input";
import { OrderButtons, ActiveToggle } from "@/components/admin/order-buttons";
import { addGalleryAction, addReviewAction, moveGalleryAction, toggleGalleryAction, updateGalleryAction, updateReviewAction } from "./actions";

type Pro = { id: string; name: string };

/** Envio de fotos com pré-visualização. Desmarque "Publicar agora" para guardar como rascunho. */
export function AddGalleryForm({ barbers, fixedBarberId }: { barbers: Pro[]; fixedBarberId?: string }) {
  return (
    <ActionForm action={addGalleryAction} resetOnSuccess className="grid gap-4 sm:grid-cols-2">
      <ImageInput name="images" label="Fotos (até 12 por vez)" multiple required removable={false} className="sm:col-span-2"
        hint="Confira a prévia antes de enviar. JPG, PNG ou WEBP até 12 MB cada; as fotos são reduzidas e otimizadas." />
      <Field label="Título (opcional)"><Input name="caption" maxLength={120} placeholder="Ex.: Degradê navalhado" /></Field>
      {fixedBarberId ? <input type="hidden" name="barber_id" value={fixedBarberId} /> : (
        <Field label="Profissional (opcional)">
          <Select name="barber_id" defaultValue=""><option value="">—</option>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        </Field>
      )}
      <Field label="Descrição (opcional)" className="sm:col-span-2"><Textarea name="description" maxLength={300} rows={2} /></Field>
      <div className="sm:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Checkbox name="published" label="Publicar agora no site (desmarque para salvar como rascunho)" defaultChecked />
        <SubmitButton pendingText="Enviando…" className="w-full sm:w-auto">Enviar fotos</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function GalleryItemForm({ g, barbers, first, last }: {
  g: { id: string; url: string; caption: string | null; description: string | null; barber_id: string | null; published: boolean };
  barbers: Pro[]; first: boolean; last: boolean;
}) {
  const label = g.caption ? `a foto "${g.caption}"` : "esta foto";
  return (
    <div className={`flex flex-col overflow-hidden rounded-2xl border bg-coal ${g.published ? "border-white/5" : "border-dashed border-amber-400/30"}`}>
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={g.url} alt={g.caption ?? ""} loading="lazy" className={`aspect-square w-full object-cover ${g.published ? "" : "opacity-60"}`} />
        {!g.published && <span className="absolute left-2 top-2 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-semibold text-ink">Rascunho</span>}
      </div>
      <div className="flex items-center justify-between gap-2 border-b border-white/5 px-2 py-1">
        <ActiveToggle id={g.id} active={g.published} action={toggleGalleryAction} label={label} />
        <OrderButtons id={g.id} action={moveGalleryAction} first={first} last={last} label={g.caption ?? "foto"} />
      </div>
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm text-bone/85 [&::-webkit-details-marker]:hidden">
          <span className="truncate">{g.caption || <span className="text-smoke">Sem título</span>}</span>
          <span className="shrink-0 text-xs text-gold-light group-open:hidden">Editar</span>
        </summary>
        <ActionForm action={updateGalleryAction} className="space-y-3 px-3 pb-3">
          <input type="hidden" name="id" value={g.id} />
          <Field label="Título"><Input name="caption" defaultValue={g.caption ?? ""} maxLength={120} /></Field>
          <Field label="Descrição"><Textarea name="description" defaultValue={g.description ?? ""} maxLength={300} rows={2} /></Field>
          <Field label="Profissional">
            <Select name="barber_id" defaultValue={g.barber_id ?? ""}><option value="">—</option>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
          </Field>
          <ImageInput key={g.url} name="image" label="Trocar foto" removable={false} aspect="aspect-square" />
          <Checkbox name="published" label="Publicada no site" defaultChecked={g.published} />
          <SubmitButton size="sm" className="w-full">Salvar</SubmitButton>
        </ActionForm>
        <ActionForm action={updateGalleryAction} confirm={`Excluir ${label}? O arquivo também é apagado do armazenamento.`} confirmLabel="Excluir" className="px-3 pb-3">
          <input type="hidden" name="id" value={g.id} /><input type="hidden" name="delete" value="1" />
          <button className="min-h-11 text-sm text-red-300 hover:underline desk:min-h-8">Excluir foto</button>
        </ActionForm>
      </details>
    </div>
  );
}

export function AddReviewForm() {
  return (
    <ActionForm action={addReviewAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2">
      <p className="sm:col-span-2 text-xs text-amber-200">Cadastre apenas avaliações reais, copiadas de uma fonte verificável (Google, Instagram etc.), com autorização quando necessário.</p>
      <Field label="Autor"><Input name="author_name" required maxLength={80} /></Field>
      <Field label="Nota (1–5, opcional)"><Input name="rating" type="number" min={1} max={5} /></Field>
      <Field label="Texto" className="sm:col-span-2"><Textarea name="body" required maxLength={600} /></Field>
      <Field label="Fonte"><Input name="source" required placeholder="Google" /></Field>
      <Field label="Link da avaliação"><Input name="source_url" type="url" /></Field>
      <Field label="Data"><Input name="review_date" type="date" /></Field>
      <div className="flex items-end"><SubmitButton>Adicionar avaliação</SubmitButton></div>
    </ActionForm>
  );
}

export function ReviewItem({ r }: { r: { id: string; author_name: string; body: string; source: string; rating: number | null; published: boolean } }) {
  return (
    <li className="rounded-xl border border-white/5 bg-coal p-3 text-sm">
      <p><strong>{r.author_name}</strong> · {r.source}{r.rating ? ` · ${r.rating}★` : ""}</p>
      <p className="mt-1 text-bone/80">{r.body}</p>
      <div className="mt-2 flex items-center gap-4">
        <ActionForm action={updateReviewAction} className="flex items-center gap-2">
          <input type="hidden" name="id" value={r.id} />
          <Checkbox name="published" label="Publicada" defaultChecked={r.published} />
          <SubmitButton size="sm" variant="subtle">Salvar</SubmitButton>
        </ActionForm>
        <ActionForm action={updateReviewAction} confirm="Excluir esta avaliação?" confirmLabel="Excluir">
          <input type="hidden" name="id" value={r.id} /><input type="hidden" name="delete" value="1" />
          <button className="text-xs text-red-300 hover:underline">Excluir</button>
        </ActionForm>
      </div>
    </li>
  );
}
