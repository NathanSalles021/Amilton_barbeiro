import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Appointment, Barber, Customer, Payment, Service } from "@/lib/types";

export type ApptRow = Appointment & {
  customer: Pick<Customer, "id" | "name" | "phone"> | null;
  barber: Pick<Barber, "id" | "name"> | null;
  service: Pick<Service, "id" | "name" | "duration_minutes"> | null;
  payment: Pick<Payment, "id" | "status" | "method" | "amount_cents" | "paid_at"> | null;
  coupon: { code: string } | null;
};

export const APPT_SELECT =
  "*, customer:customers(id,name,phone), barber:barbers!appointments_barber_id_fkey(id,name), service:services(id,name,duration_minutes), payment:payments(id,status,method,amount_cents,paid_at), coupon:coupons(code)";

export async function listBarbers(onlyActive = false) {
  const sb = await createClient();
  let q = sb.from("barbers").select("*").order("display_order").order("name");
  if (onlyActive) q = q.eq("active", true);
  const { data } = await q;
  return (data ?? []) as Barber[];
}
export async function listServices(onlyActive = false) {
  const sb = await createClient();
  let q = sb.from("services").select("*").order("display_order").order("name");
  if (onlyActive) q = q.eq("active", true);
  const { data } = await q;
  return (data ?? []) as Service[];
}

/** Normaliza o retorno de relação 1-1 do PostgREST (objeto ou array). */
export function one<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}
export function normalizeAppt(r: Record<string, unknown>): ApptRow {
  return { ...(r as unknown as ApptRow), payment: one(r.payment as ApptRow["payment"]), coupon: one(r.coupon as ApptRow["coupon"]) };
}
