"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { createCouponAction, toggleCouponAction } from "./actions";

export function CouponCreateForm({ services }: { services: { id: string; name: string }[] }) {
  return (
    <ActionForm action={createCouponAction} resetOnSuccess className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Código" hint="Letras, números, - ou _">
          <Input name="code" required minLength={3} maxLength={30} placeholder="EX: BEMVINDO10" className="uppercase" />
        </Field>
        <Field label="Tipo de desconto">
          <Select name="discount_type" defaultValue="percent">
            <option value="percent">Percentual (%)</option>
            <option value="fixed">Valor fixo (R$)</option>
          </Select>
        </Field>
        <Field label="Desconto" hint="Ex.: 10 (= 10% ou R$ 10,00)">
          <Input name="discount_value" required inputMode="decimal" />
        </Field>
      </div>
      <Field label="Descrição (opcional, aparece para o cliente)">
        <Textarea name="description" maxLength={200} rows={2} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Usos no total" hint="Vazio = ilimitado"><Input name="max_redemptions" inputMode="numeric" /></Field>
        <Field label="Usos por cliente" hint="Vazio = ilimitado"><Input name="max_per_customer" inputMode="numeric" /></Field>
        <Field label="Valor mínimo do serviço (R$)"><Input name="min_order" inputMode="decimal" /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Válido a partir de"><Input type="date" name="valid_from" /></Field>
        <Field label="Válido até"><Input type="date" name="valid_until" /></Field>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold uppercase tracking-wider text-smoke">Serviços (nenhum marcado = todos)</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {services.map((s) => (
            <label key={s.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-bone/90 desk:min-h-8">
              <input type="checkbox" name="service_ids" value={s.id} className="size-5 shrink-0 accent-[#c9a45c] desk:size-4" /> {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      <SubmitButton>Criar cupom</SubmitButton>
    </ActionForm>
  );
}

export function CouponToggle({ id, active }: { id: string; active: boolean }) {
  return (
    <ActionForm action={toggleCouponAction} confirm={active ? "Desativar este cupom?" : undefined}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? "false" : "true"} />
      <SubmitButton size="sm" variant={active ? "ghost" : "outline"} pendingText="…">{active ? "Desativar" : "Reativar"}</SubmitButton>
    </ActionForm>
  );
}
