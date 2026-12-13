"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { check, optStr, run, str } from "@/lib/admin/run";
import type { ActionResult } from "@/lib/types";

function phone(v: string) {
  let d = v.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (!/^55\d{10,11}$/.test(d)) throw new Error("INVALID_PHONE");
  return d;
}

export async function createCustomerAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let id: string | null = null;
  const r = await run(async () => {
    await assertStaff("customers.manage");
    const sb = await createClient();
    const name = str(fd, "name");
    if (name.length < 2) throw new Error("INVALID_NAME");
    const row = check(await sb.from("customers").insert({ name, phone: phone(str(fd, "phone")) }).select("id").single()) as { id: string };
    id = row.id;
  });
  if (r.ok && id) redirect(`/admin/clientes/${id}`);
  return r;
}

export async function updateCustomerAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("customers.manage");
    const id = str(fd, "id");
    if (!z.string().uuid().safeParse(id).success) throw new Error("NOT_FOUND");
    const email = optStr(fd, "email");
    if (email && !z.string().email().safeParse(email).success) throw new Error("Campo inválido: e-mail");
    const sb = await createClient();
    check(await sb.from("customers").update({
      name: str(fd, "name"), phone: phone(str(fd, "phone")), email, preferences: optStr(fd, "preferences"), notes: optStr(fd, "notes"),
    }).eq("id", id));
  }, { message: "Cliente salvo." });
}
