"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { addGalleryAction, addReviewAction, updateGalleryAction, updateReviewAction } from "./actions";

export function AddGalleryForm({ barbers }: { barbers: { id: string; name: string }[] }) {
  return (
    <ActionForm action={addGalleryAction} resetOnSuccess className="grid gap-3 sm:grid-cols-4 sm:items-end">
      <Field label="Fotos (até 12)" className="sm:col-span-2">
        <input type="file" name="images" multiple required accept="image/jpeg,image/png,image/webp" className="block w-full min-h-11 text-sm text-smoke file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border-0 file:bg-steel file:px-4 file:text-bone desk:min-h-9 desk:file:min-h-9" />
      </Field>
      <Field label="Legenda"><Input name="caption" maxLength={120} /></Field>
      <Field label="Profissional">
        <Select name="barber_id" defaultValue=""><option value="">—</option>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
      </Field>
      <SubmitButton pendingText="Enviando…">Adicionar</SubmitButton>
    </ActionForm>
  );
}

export function GalleryItemForm({ g }: { g: { id: string; url: string; caption: string | null; display_order: number; published: boolean } }) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/5 bg-coal">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={g.url} alt={g.caption ?? ""} className="aspect-square w-full object-cover" />
      <ActionForm action={updateGalleryAction} className="space-y-2 p-3">
        <input type="hidden" name="id" value={g.id} />
        <Input name="caption" defaultValue={g.caption ?? ""} placeholder="Legenda" />
        <div className="flex items-center gap-2">
          <Input name="display_order" type="number" defaultValue={g.display_order} className="w-20" aria-label="Ordem" />
          <Checkbox name="published" label="Publicada" defaultChecked={g.published} />
        </div>
        <SubmitButton size="sm" variant="subtle">Salvar</SubmitButton>
      </ActionForm>
      <ActionForm action={updateGalleryAction} confirm="Excluir esta foto?" className="px-3 pb-3">
        <input type="hidden" name="id" value={g.id} /><input type="hidden" name="delete" value="1" />
        <button className="text-xs text-red-300 hover:underline">Excluir</button>
      </ActionForm>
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
        <ActionForm action={updateReviewAction} confirm="Excluir esta avaliação?">
          <input type="hidden" name="id" value={r.id} /><input type="hidden" name="delete" value="1" />
          <button className="text-xs text-red-300 hover:underline">Excluir</button>
        </ActionForm>
      </div>
    </li>
  );
}
