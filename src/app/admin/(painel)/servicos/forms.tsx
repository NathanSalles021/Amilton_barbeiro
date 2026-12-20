"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { ImageInput } from "@/components/ui/image-input";
import type { Service } from "@/lib/types";
import { createServiceAction, deleteServiceAction, updateServiceAction } from "./actions";

function Base({ s }: { s?: Service }) {
  return (
    <>
      <Field label="Nome" className="sm:col-span-2"><Input name="name" required maxLength={80} defaultValue={s?.name} /></Field>
      <Field label="Preço (R$)"><Input name="price" required inputMode="decimal" placeholder="45,00" defaultValue={s ? (s.price_cents / 100).toFixed(2).replace(".", ",") : ""} /></Field>
      <Field label="Duração (min)"><Input name="duration_minutes" type="number" inputMode="numeric" min={5} max={480} required defaultValue={s?.duration_minutes ?? 30} /></Field>
      <Field label="Intervalo após (min)" hint="Limpeza/preparo antes do próximo cliente"><Input name="buffer_minutes" type="number" inputMode="numeric" min={0} max={120} defaultValue={s?.buffer_minutes ?? 0} /></Field>
      <Field label="Descrição (opcional)" className="sm:col-span-2"><Textarea name="description" defaultValue={s?.description ?? ""} maxLength={300} placeholder="Aparece no site, abaixo do nome" /></Field>
    </>
  );
}

export function NewServiceForm() {
  return (
    <ActionForm action={createServiceAction} className="grid gap-4 sm:grid-cols-2">
      <Base />
      <ImageInput name="image" label="Foto (opcional)" aspect="aspect-square" removable={false} className="sm:col-span-2" hint="JPG, PNG ou WEBP até 12 MB. É reduzida e otimizada automaticamente." />
      <p className="text-xs text-smoke sm:col-span-2">Depois de criar, marque quais profissionais fazem este serviço para ele aparecer no agendamento.</p>
      <div className="sm:col-span-2"><SubmitButton className="w-full sm:w-auto" pendingText="Criando…">Criar serviço</SubmitButton></div>
    </ActionForm>
  );
}

export function EditServiceForm({ s, barbers, selected, imageUrl }: { s: Service; barbers: { id: string; name: string }[]; selected: string[]; imageUrl: string | null }) {
  return (
    <div className="space-y-6">
      <ActionForm action={updateServiceAction} className="grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="id" value={s.id} />
        <Base s={s} />
        <ImageInput name="image" label="Foto" currentUrl={imageUrl} aspect="aspect-square" className="sm:col-span-2" hint="JPG, PNG ou WEBP até 12 MB. A nova foto só aparece no site depois de salvar." />
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-smoke">Profissionais que realizam</legend>
          {barbers.length === 0 ? <p className="text-sm text-smoke">Cadastre profissionais primeiro.</p>
            : <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3">{barbers.map((b) => <Checkbox key={b.id} name="barber_ids" value={b.id} label={b.name} defaultChecked={selected.includes(b.id)} />)}</div>}
        </fieldset>
        <div className="sm:col-span-2 rounded-xl border border-white/5 bg-coal/60 p-3">
          <Checkbox name="active" label="Ativo: aparece no site e no agendamento" defaultChecked={s.active} />
          <p className="mt-1 text-xs text-smoke">Mudar preço ou duração não altera agendamentos já feitos: cada um guarda o valor combinado.</p>
        </div>
        <div className="sm:col-span-2"><SubmitButton className="w-full sm:w-auto">Salvar serviço</SubmitButton></div>
      </ActionForm>
      <ActionForm action={deleteServiceAction} confirm="Excluir este serviço definitivamente? Se ele já tiver agendamentos, a exclusão é bloqueada para preservar o histórico — nesse caso, desative-o." confirmLabel="Excluir">
        <input type="hidden" name="id" value={s.id} />
        <SubmitButton variant="ghost" size="sm" className="text-red-300" pendingText="Excluindo…">Excluir serviço</SubmitButton>
      </ActionForm>
    </div>
  );
}
