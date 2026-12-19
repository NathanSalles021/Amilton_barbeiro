"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import type { Service } from "@/lib/types";
import { createServiceAction, deleteServiceAction, updateServiceAction } from "./actions";

function Base({ s }: { s?: Service }) {
  return (
    <>
      <Field label="Nome"><Input name="name" required defaultValue={s?.name} /></Field>
      <Field label="Preço (R$)"><Input name="price" required inputMode="decimal" defaultValue={s ? (s.price_cents / 100).toFixed(2).replace(".", ",") : ""} /></Field>
      <Field label="Duração (min)"><Input name="duration_minutes" type="number" min={5} max={480} required defaultValue={s?.duration_minutes} /></Field>
      <Field label="Intervalo após (min)" hint="Tempo de limpeza/preparo antes do próximo cliente"><Input name="buffer_minutes" type="number" min={0} max={120} defaultValue={s?.buffer_minutes ?? 0} /></Field>
      <Field label="Ordem"><Input name="display_order" type="number" defaultValue={s?.display_order ?? 0} /></Field>
    </>
  );
}

export function NewServiceForm() {
  return (
    <ActionForm action={createServiceAction} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:items-end">
      <Base />
      <SubmitButton>Criar serviço</SubmitButton>
    </ActionForm>
  );
}

export function EditServiceForm({ s, barbers, selected, imageUrl }: { s: Service; barbers: { id: string; name: string }[]; selected: string[]; imageUrl: string | null }) {
  return (
    <div className="space-y-6">
      <ActionForm action={updateServiceAction} className="grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="id" value={s.id} />
        <Base s={s} />
        <Field label="Descrição" className="sm:col-span-2"><Textarea name="description" defaultValue={s.description ?? ""} maxLength={300} /></Field>
        <Field label="Imagem">
          <input type="file" name="image" accept="image/jpeg,image/png,image/webp" className="block w-full min-h-11 text-sm text-smoke file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border-0 file:bg-steel file:px-4 file:text-bone desk:min-h-9 desk:file:min-h-9" />
        </Field>
        <div className="flex items-end gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {imageUrl && <img src={imageUrl} alt="" className="size-16 rounded-xl object-cover" />}
          {imageUrl && <Checkbox name="remove_image" label="Remover imagem" />}
        </div>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-smoke">Profissionais habilitados</legend>
          <div className="grid gap-2 sm:grid-cols-3">{barbers.map((b) => <Checkbox key={b.id} name="barber_ids" value={b.id} label={b.name} defaultChecked={selected.includes(b.id)} />)}</div>
        </fieldset>
        <Checkbox name="active" label="Ativo (disponível no site)" defaultChecked={s.active} />
        <div className="sm:col-span-2"><SubmitButton>Salvar</SubmitButton></div>
      </ActionForm>
      <ActionForm action={deleteServiceAction} confirm="Excluir este serviço definitivamente? Se houver agendamentos, a exclusão será bloqueada e você poderá desativá-lo.">
        <input type="hidden" name="id" value={s.id} />
        <SubmitButton variant="danger" size="sm" pendingText="Excluindo…">Excluir serviço</SubmitButton>
      </ActionForm>
    </div>
  );
}
