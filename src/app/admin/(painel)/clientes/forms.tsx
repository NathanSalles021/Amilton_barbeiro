"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Textarea } from "@/components/ui/field";
import type { Customer } from "@/lib/types";
import { createCustomerAction, updateCustomerAction } from "./actions";

export function NewCustomerForm() {
  return (
    <ActionForm action={createCustomerAction} className="flex flex-wrap items-end gap-2">
      <Field label="Nome" className="min-w-48 flex-1"><Input name="name" required /></Field>
      <Field label="Celular" className="min-w-40"><Input name="phone" required inputMode="tel" /></Field>
      <SubmitButton>Cadastrar cliente</SubmitButton>
    </ActionForm>
  );
}

export function EditCustomerForm({ c }: { c: Customer }) {
  return (
    <ActionForm action={updateCustomerAction} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={c.id} />
      <Field label="Nome"><Input name="name" defaultValue={c.name} required /></Field>
      <Field label="Celular"><Input name="phone" defaultValue={c.phone.replace(/^55/, "")} required /></Field>
      <Field label="E-mail"><Input name="email" type="email" defaultValue={c.email ?? ""} /></Field>
      <div />
      <Field label="Preferências" className="sm:col-span-2" hint="Ex.: corte preferido, máquina, acabamento"><Textarea name="preferences" defaultValue={c.preferences ?? ""} maxLength={500} /></Field>
      <Field label="Observações operacionais" className="sm:col-span-2"><Textarea name="notes" defaultValue={c.notes ?? ""} maxLength={1000} /></Field>
      <div className="sm:col-span-2"><SubmitButton>Salvar</SubmitButton></div>
    </ActionForm>
  );
}
