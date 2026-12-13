"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { check, num, optStr, run, str } from "@/lib/admin/run";
import { localToIso } from "@/lib/format";
import type { ActionResult } from "@/lib/types";

export async function createCouponAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    const staff = await assertStaff("coupons.manage");
    const sb = await createClient();
    const code = str(fd, "code").toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new Error("Informe um código de 3 a 30 caracteres (letras, números, - ou _).");
    const type = str(fd, "discount_type") === "fixed" ? "fixed" : "percent";
    const raw = num(fd, "discount_value");
    if (raw === null || raw <= 0) throw new Error("Informe o valor do desconto.");
    const value = type === "percent" ? Math.round(raw) : Math.round(raw * 100);
    if (type === "percent" && value > 100) throw new Error("Informe um percentual de 1 a 100.");
    const minOrder = num(fd, "min_order");
    const maxRed = num(fd, "max_redemptions");
    const maxCust = num(fd, "max_per_customer");
    const from = str(fd, "valid_from");
    const until = str(fd, "valid_until");
    const services = fd.getAll("service_ids").map(String).filter((v) => z.string().uuid().safeParse(v).success);
    check(await sb.from("coupons").insert({
      code, description: optStr(fd, "description"), discount_type: type, discount_value: value,
      min_order_cents: minOrder ? Math.round(minOrder * 100) : 0,
      max_redemptions: maxRed ? Math.round(maxRed) : null,
      max_per_customer: maxCust ? Math.round(maxCust) : null,
      valid_from: from ? localToIso(from, "00:00") : null,
      valid_until: until ? localToIso(until, "23:59") : null,
      service_ids: services.length ? services : null,
      created_by: staff.userId,
    }));
  }, { revalidate: ["/admin/cupons"], message: "Cupom criado." });
}

export async function toggleCouponAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return run(async () => {
    await assertStaff("coupons.manage");
    const id = str(fd, "id");
    if (!z.string().uuid().safeParse(id).success) throw new Error("NOT_FOUND");
    const sb = await createClient();
    check(await sb.from("coupons").update({ active: str(fd, "active") === "true" }).eq("id", id));
  }, { revalidate: ["/admin/cupons"], message: "Cupom atualizado." });
}
