"use client";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { notesAction, paymentAction } from "../actions";
import { PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { AppointmentStatus, PaymentMethod, PaymentStatus } from "@/lib/types";

export function PaymentForm({ payment, appointmentStatus }: {
  payment: { id: string; status: PaymentStatus; method: PaymentMethod; amount_cents: number }; appointmentStatus: AppointmentStatus;
}) {
  const canConfirm = ["confirmed", "completed"].includes(appointmentStatus);
  return (
    <ActionForm action={paymentAction} className="mt-4 space-y-3 border-t border-white/5 pt-4">
      <input type="hidden" name="payment_id" value={payment.id} />
      <Field label="Novo status">
        <Select name="status" defaultValue={payment.status === "pending" || payment.status === "in_review" ? "confirmed" : payment.status}>
          <option value="confirmed" disabled={!canConfirm}>Confirmado (recebido){!canConfirm ? " — aprove o agendamento antes" : ""}</option>
          <option value="in_review">Em análise</option>
          <option value="pending">Pendente</option>
          <option value="rejected">Recusado</option>
          <option value="cancelled">Cancelado</option>
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Forma recebida">
          <Select name="method" defaultValue={payment.method}>
            {Object.entries(PAYMENT_METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Valor (R$)"><Input name="amount" inputMode="decimal" defaultValue={(payment.amount_cents / 100).toFixed(2).replace(".", ",")} /></Field>
      </div>
      <Field label="Observação"><Input name="notes" maxLength={200} /></Field>
      <SubmitButton size="sm">Atualizar pagamento</SubmitButton>
    </ActionForm>
  );
}

export function NotesForm({ id, value }: { id: string; value: string }) {
  return (
    <ActionForm action={notesAction} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <Textarea name="internal_notes" aria-label="Observações internas" defaultValue={value} maxLength={1000} placeholder="Visível apenas para a equipe" />
      <SubmitButton size="sm" variant="subtle">Salvar</SubmitButton>
    </ActionForm>
  );
}
