"use server";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { check, num, optStr, run } from "@/lib/admin/run";
import { uploadMedia } from "@/lib/admin/upload";
import type { ActionResult, PaymentMethod } from "@/lib/types";

const RV = ["/admin", "/"];
const lines = (v: string | null) => (v ?? "").split("\n").map((l) => l.trim()).filter(Boolean);

export async function saveContentAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("content.manage");
    const sb = await createClient();
    const patch: Record<string, unknown> = {
      tagline: optStr(fd, "tagline"), headline: optStr(fd, "headline"), subheadline: optStr(fd, "subheadline"),
      about_text: optStr(fd, "about_text"), history_text: optStr(fd, "history_text"), seo_description: optStr(fd, "seo_description"),
      differentials: lines(optStr(fd, "differentials")).map((l) => { const [title, ...rest] = l.split("|"); return { title: title.trim(), text: rest.join("|").trim() }; }),
      opening_hours: lines(optStr(fd, "opening_hours")).map((l) => { const [label, ...rest] = l.split("|"); return { label: label.trim(), value: rest.join("|").trim() }; }),
    };
    for (const [field, col] of [["logo", "logo_path"], ["hero", "hero_image_path"], ["about_image", "about_image_path"]] as const) {
      const p = await uploadMedia(fd.get(field), "site");
      if (p) patch[col] = p;
      if (fd.get(`remove_${field}`) === "on") patch[col] = null;
    }
    check(await sb.from("shop_settings").update(patch).eq("id", true));
  }, { revalidate: RV, message: "Conteúdo do site salvo." });
}

export async function saveSettingsAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("settings.manage");
    const sb = await createClient();
    let wa = (optStr(fd, "whatsapp_phone") ?? "").replace(/\D/g, "");
    if (wa && (wa.length === 10 || wa.length === 11)) wa = `55${wa}`;
    if (wa && !/^55\d{10,11}$/.test(wa)) throw new Error("INVALID_PHONE");
    const methods = fd.getAll("accepted_payment_methods").map(String) as PaymentMethod[];
    if (!methods.length) throw new Error("Selecione ao menos uma forma de pagamento.");
    const int = (k: string, min: number, max: number) => {
      const v = num(fd, k);
      if (v === null || !Number.isInteger(v) || v < min || v > max) throw new Error(`Campo inválido: ${k}`);
      return v;
    };
    let embed = optStr(fd, "maps_embed_url");
    const m = embed?.match(/src="([^"]+)"/); // aceita o <iframe> colado do Google Maps
    if (m) embed = m[1];
    if (embed && !/^https:\/\/(www\.)?google\.com\/maps\/embed/.test(embed)) throw new Error("Campo inválido: use o link de incorporação do Google Maps (Compartilhar > Incorporar).");
    check(await sb.from("shop_settings").update({
      name: optStr(fd, "name") ?? "Barbearia dos Mano",
      address_line: optStr(fd, "address_line"), city: optStr(fd, "city"), maps_url: optStr(fd, "maps_url"), maps_embed_url: embed,
      whatsapp_phone: wa || null, instagram_url: optStr(fd, "instagram_url"), google_reviews_url: optStr(fd, "google_reviews_url"),
      pix_key: optStr(fd, "pix_key"), pix_key_type: optStr(fd, "pix_key_type"), pix_receiver_name: optStr(fd, "pix_receiver_name"),
      pix_instructions: optStr(fd, "pix_instructions"), pix_receipt_upload_enabled: fd.get("pix_receipt_upload_enabled") === "on",
      accepted_payment_methods: methods,
      slot_interval_minutes: int("slot_interval_minutes", 5, 120),
      min_advance_minutes: int("min_advance_minutes", 0, 10080),
      max_advance_days: int("max_advance_days", 1, 365),
      pending_hold_minutes: int("pending_hold_minutes", 0, 10080),
      pending_expire_hours: int("pending_expire_hours", 0, 720),
      max_pending_per_phone: int("max_pending_per_phone", 1, 10),
      customer_cancel_min_hours: int("customer_cancel_min_hours", 0, 168),
      reminder_hours_before: int("reminder_hours_before", 0, 168),
    }).eq("id", true));
  }, { revalidate: RV, message: "Configurações salvas." });
}
