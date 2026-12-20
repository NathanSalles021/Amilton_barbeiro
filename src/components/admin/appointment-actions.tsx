"use client";
import { ChevronDown } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import {
  approveAction, cancelAction, outcomeAction, rejectAction, rescheduleAction, suggestAction,
} from "@/app/admin/(painel)/agendamentos/actions";
import { isoToDatetimeLocal } from "@/lib/format";
import type { AppointmentStatus } from "@/lib/types";

type Pro = { id: string; name: string };

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-white/5 bg-coal/60 open:bg-coal">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl px-4 text-sm font-medium desk:min-h-11 [&::-webkit-details-marker]:hidden">
        <span className="flex-1 text-bone/90 group-open:text-gold-light">{title}</span>
        <ChevronDown className="size-4 shrink-0 text-smoke transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-4 pb-4 [&_button[type=submit]]:w-full sm:[&_button[type=submit]]:w-auto">{children}</div>
    </details>
  );
}

export function AppointmentActions({
  id, status, startsAt, barberId, barbers, canManage, canOutcome, compact = false,
}: {
  id: string; status: AppointmentStatus; startsAt: string; barberId: string; barbers: Pro[];
  canManage: boolean; canOutcome: boolean; compact?: boolean;
}) {
  const started = new Date(startsAt) <= new Date();
  const barberSelect = (name = "barber_id", label = "Profissional") => (
    <Field label={label}>
      <Select name={name} defaultValue="">
        <option value="">Manter o atual</option>
        {barbers.filter((b) => b.id !== barberId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </Select>
    </Field>
  );

  return (
    <div className="space-y-2">
      {canManage && status === "pending" && (
        <>
          <ActionForm action={approveAction} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
            <input type="hidden" name="id" value={id} />
            {!compact && <div className="min-w-0 sm:min-w-48 sm:flex-1">{barberSelect("barber_id", "Aprovar com")}</div>}
            <SubmitButton pendingText="Aprovando…" className="w-full sm:w-auto">Aprovar</SubmitButton>
          </ActionForm>
          <Panel title="Recusar">
            <ActionForm action={rejectAction} confirm="Recusar esta solicitação? O cliente será avisado." confirmLabel="Recusar" className="space-y-3">
              <input type="hidden" name="id" value={id} />
              <Field label="Motivo (opcional, enviado ao cliente)"><Textarea name="reason" maxLength={300} /></Field>
              <SubmitButton variant="danger" pendingText="Recusando…">Recusar solicitação</SubmitButton>
            </ActionForm>
          </Panel>
          <Panel title="Sugerir outro horário">
            <ActionForm action={suggestAction} className="space-y-3">
              <input type="hidden" name="id" value={id} />
              <Field label="Novo horário"><Input type="datetime-local" name="starts_at" required defaultValue={isoToDatetimeLocal(startsAt)} /></Field>
              {barberSelect()}
              <Field label="Mensagem (opcional)"><Input name="message" maxLength={200} /></Field>
              <SubmitButton variant="outline">Enviar sugestão</SubmitButton>
            </ActionForm>
          </Panel>
        </>
      )}
      {canManage && (status === "pending" || status === "confirmed") && (
        <>
          <Panel title={status === "pending" ? "Alterar horário/profissional do pedido" : "Reagendar ou trocar profissional"}>
            <ActionForm action={rescheduleAction} className="space-y-3">
              <input type="hidden" name="id" value={id} />
              <Field label="Data e hora"><Input type="datetime-local" name="starts_at" required defaultValue={isoToDatetimeLocal(startsAt)} /></Field>
              {barberSelect()}
              <SubmitButton variant="outline">Salvar alteração</SubmitButton>
            </ActionForm>
          </Panel>
          {status === "confirmed" && (
            <Panel title="Cancelar agendamento">
              <ActionForm action={cancelAction} confirm="Cancelar este agendamento? O cliente será avisado." confirmLabel="Cancelar agendamento" className="space-y-3">
                <input type="hidden" name="id" value={id} />
                <Field label="Motivo (opcional)"><Textarea name="reason" maxLength={300} /></Field>
                <SubmitButton variant="danger">Cancelar agendamento</SubmitButton>
              </ActionForm>
            </Panel>
          )}
        </>
      )}
      {canOutcome && ["confirmed", "completed", "no_show"].includes(status) && started && (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap [&_button]:w-full sm:[&_button]:w-auto">
          {status !== "completed" && (
            <ActionForm action={outcomeAction}>
              <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="completed" />
              <SubmitButton variant="subtle" size="sm">Marcar como concluído</SubmitButton>
            </ActionForm>
          )}
          {status !== "no_show" && (
            <ActionForm action={outcomeAction} confirm="Marcar que o cliente não compareceu?" confirmLabel="Marcar falta">
              <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="no_show" />
              <SubmitButton variant="subtle" size="sm">Não compareceu</SubmitButton>
            </ActionForm>
          )}
        </div>
      )}
      {canOutcome && status === "confirmed" && !started && (
        <p className="text-xs text-smoke">Concluído / não compareceu ficam disponíveis após o horário de início.</p>
      )}
    </div>
  );
}
