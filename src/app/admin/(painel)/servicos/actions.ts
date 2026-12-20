"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { cents, check, num, optStr, run, str } from "@/lib/admin/run";
import { removeMedia, uploadMedia } from "@/lib/admin/upload";
import { moveRow } from "@/lib/admin/reorder";
import type { ActionResult } from "@/lib/types";

const uuid = (v: string) => { if (!z.string().uuid().safeParse(v).success) throw new Error("NOT_FOUND"); return v; };

function fields(fd: FormData) {
  const duration = num(fd, "duration_minutes");
  if (!duration || duration < 5 || duration > 480) throw new Error("Campo inválido: duração (5 a 480 min)");
  const buffer = num(fd, "buffer_minutes") ?? 0;
  if (buffer < 0 || buffer > 120) throw new Error("Campo inválido: intervalo (0 a 120 min)");
  const name = str(fd, "name");
  if (name.length < 2) throw new Error("Informe o nome do serviço.");
  return { name, description: optStr(fd, "description"), price_cents: cents(fd, "price"), duration_minutes: duration, buffer_minutes: buffer };
}

export async function createServiceAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let id: string | null = null;
  const r = await run(async () => {
    await assertStaff("services.manage");
    const sb = await createClient();
    const img = await uploadMedia(fd.get("image"), "services");
    // Novo serviço entra no fim da lista do site
    const { data: last } = await sb.from("services").select("display_order").order("display_order", { ascending: false }).limit(1).maybeSingle();
    const row = check(await sb.from("services").insert({ ...fields(fd), display_order: (last?.display_order ?? 0) + 10, image_path: img }).select("id").single()) as { id: string };
    id = row.id;
  }, { revalidate: ["/admin", "/"] });
  if (r.ok && id) redirect(`/admin/servicos/${id}`);
  return r;
}

export async function updateServiceAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("services.manage");
    const sb = await createClient();
    const id = uuid(str(fd, "id"));
    const { data: old } = await sb.from("services").select("image_path").eq("id", id).maybeSingle();
    const img = await uploadMedia(fd.get("image"), "services");
    const patch: Record<string, unknown> = { ...fields(fd), active: fd.get("active") === "on" };
    if (img) patch.image_path = img;
    else if (fd.get("remove_image") === "on") patch.image_path = null;
    check(await sb.from("services").update(patch).eq("id", id));
    // Preço/duração novos valem só para pedidos futuros: cada agendamento guarda o próprio preço
    if ("image_path" in patch && old?.image_path) await removeMedia(old.image_path);
    check(await sb.rpc("set_service_barbers", { p_service: id, p_barbers: fd.getAll("barber_ids").map(String).map(uuid) }));
  }, { revalidate: ["/admin", "/"], message: "Serviço salvo." });
}

export async function moveServiceAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("services.manage");
    await moveRow("services", uuid(str(fd, "id")), str(fd, "dir") === "up" ? "up" : "down");
  }, { revalidate: ["/admin", "/"], message: "Ordem atualizada." });
}

export async function toggleServiceAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("services.manage");
    const sb = await createClient();
    const active = str(fd, "active") === "1";
    check(await sb.from("services").update({ active }).eq("id", uuid(str(fd, "id"))));
    return active;
  }, { revalidate: ["/admin", "/"], message: "Disponibilidade do serviço atualizada." });
}

export async function deleteServiceAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const r = await run(async () => {
    await assertStaff("services.manage");
    const sb = await createClient();
    check(await sb.from("services").delete().eq("id", uuid(str(fd, "id"))));
  }, { revalidate: ["/admin", "/"] });
  if (r.ok) redirect("/admin/servicos");
  return r;
}
