"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { check, optStr, run, str, cents } from "@/lib/admin/run";
import { datetimeLocalToIso } from "@/lib/format";
import type { ActionResult, AppointmentStatus, PaymentMethod, PaymentStatus } from "@/lib/types";
import { dispatchForAppointment } from "@/lib/notifications/dispatch";

const id = (fd: FormData, k = "id") => {
  const v = str(fd, k);
  if (!z.string().uuid().safeParse(v).success) throw new Error("NOT_FOUND");
  return v;
};
const optId = (fd: FormData, k: string) => (str(fd, k) ? id(fd, k) : null);
const when = (fd: FormData, k = "starts_at") => {
  const v = str(fd, k);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) throw new Error("Campo inválido: data e hora");
  return datetimeLocalToIso(v);
};
const RV = ["/admin"];

export async function approveAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("appointments.manage");
    const sb = await createClient();
    const apptId = id(fd);
    check(await sb.rpc("approve_appointment", { p_id: apptId, p_barber: optId(fd, "barber_id") }));
    await dispatchForAppointment(apptId);
  }, { revalidate: RV, message: "Agendamento aprovado e cliente notificado." });
}

export async function rejectAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("appointments.manage");
    const sb = await createClient();
    const apptId = id(fd);
    check(await sb.rpc("reject_appointment", { p_id: apptId, p_reason: optStr(fd, "reason") }));
    await dispatchForAppointment(apptId);
  }, { revalidate: RV, message: "Solicitação recusada." });
}

export async function suggestAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("appointments.manage");
    const sb = await createClient();
    const apptId = id(fd);
    check(await sb.rpc("suggest_time", { p_id: apptId, p_starts_at: when(fd), p_barber: optId(fd, "barber_id"), p_message: optStr(fd, "message") }));
    await dispatchForAppointment(apptId);
  }, { revalidate: RV, message: "Sugestão enviada ao cliente." });
}

export async function rescheduleAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("appointments.manage");
    const sb = await createClient();
    const apptId = id(fd);
    check(await sb.rpc("reschedule_appointment", { p_id: apptId, p_starts_at: when(fd), p_barber: optId(fd, "barber_id") }));
    await dispatchForAppointment(apptId);
  }, { revalidate: RV, message: "Agendamento atualizado." });
}

export async function cancelAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("appointments.manage");
    const sb = await createClient();
    const apptId = id(fd);
    check(await sb.rpc("cancel_appointment", { p_id: apptId, p_reason: optStr(fd, "reason") }));
    await dispatchForAppointment(apptId);
  }, { revalidate: RV, message: "Agendamento cancelado." });
}

export async function outcomeAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff();
    const status = str(fd, "status") as AppointmentStatus;
    if (!["completed", "no_show"].includes(status)) throw new Error("INVALID_STATE");
    const sb = await createClient();
    check(await sb.rpc("set_appointment_outcome", { p_id: id(fd), p_status: status }));
  }, { revalidate: RV, message: "Status atualizado." });
}

export async function notesAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("appointments.manage");
    const sb = await createClient();
    check(await sb.from("appointments").update({ internal_notes: optStr(fd, "internal_notes") }).eq("id", id(fd)));
  }, { revalidate: RV, message: "Observação salva." });
}

export async function createManualAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let newId: string | null = null;
  const r = await run(async () => {
    await assertStaff("appointments.manage");
    const sb = await createClient();
    const res = check(await sb.rpc("create_manual_appointment", {
      p_customer_name: str(fd, "customer_name"), p_customer_phone: str(fd, "customer_phone"),
      p_service: id(fd, "service_id"), p_barber: id(fd, "barber_id"), p_starts_at: when(fd),
      p_payment_method: str(fd, "payment_method") as PaymentMethod, p_notes: optStr(fd, "notes"),
    })) as { id: string };
    newId = res.id;
    await dispatchForAppointment(res.id);
  }, { revalidate: RV });
  if (r.ok && newId) redirect(`/admin/agendamentos/${newId}`);
  return r;
}

export async function paymentAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("finance.manage");
    const sb = await createClient();
    const status = str(fd, "status") as PaymentStatus;
    check(await sb.rpc("set_payment_status", {
      p_payment: id(fd, "payment_id"), p_status: status,
      p_method: (optStr(fd, "method") as PaymentMethod | null),
      p_amount_cents: str(fd, "amount") ? cents(fd, "amount") : null,
      p_notes: optStr(fd, "notes"),
    }));
  }, { revalidate: RV, message: "Pagamento atualizado." });
}
