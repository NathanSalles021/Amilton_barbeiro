"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { PAYMENT_METHOD_LABEL, money } from "@/lib/format";
import { createManualAction } from "../actions";

export function NewAppointmentForm({ barbers, services, defaultDate, defaultBarber }: {
  barbers: { id: string; name: string }[]; services: { id: string; name: string; duration: number; price: number }[];
  defaultDate?: string; defaultBarber?: string;
}) {
  return (
    <ActionForm action={createManualAction} className="grid gap-4 sm:grid-cols-2">
      <Field label="Nome do cliente"><Input name="customer_name" required minLength={2} maxLength={100} /></Field>
      <Field label="Celular com DDD"><Input name="customer_phone" required inputMode="tel" placeholder="(00) 00000-0000" /></Field>
      <Field label="Serviço">
        <Select name="service_id" required defaultValue="">
          <option value="" disabled>Selecione</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.duration} min · {money(s.price)}</option>)}
        </Select>
      </Field>
      <Field label="Profissional">
        <Select name="barber_id" required defaultValue={defaultBarber ?? ""}>
          <option value="" disabled>Selecione</option>
          {barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select>
      </Field>
      <Field label="Data e hora"><Input type="datetime-local" name="starts_at" required defaultValue={defaultDate ? `${defaultDate}T09:00` : undefined} /></Field>
      <Field label="Forma de pagamento">
        <Select name="payment_method" defaultValue="cash">
          {Object.entries(PAYMENT_METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>
      <Field label="Observação interna" className="sm:col-span-2"><Textarea name="notes" maxLength={500} /></Field>
      <div className="sm:col-span-2"><SubmitButton pendingText="Criando…">Criar agendamento</SubmitButton></div>
    </ActionForm>
  );
}
