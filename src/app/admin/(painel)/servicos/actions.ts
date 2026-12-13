"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { cents, check, num, optStr, run, str } from "@/lib/admin/run";
import { uploadMedia } from "@/lib/admin/upload";
import type { ActionResult } from "@/lib/types";

const uuid = (v: string) => { if (!z.string().uuid().safeParse(v).success) throw new Error("NOT_FOUND"); return v; };

function fields(fd: FormData) {
  const duration = num(fd, "duration_minutes");
  if (!duration || duration < 5 || duration > 480) throw new Error("Campo inválido: duração (5 a 480 min)");
  const buffer = num(fd, "buffer_minutes") ?? 0;
  if (buffer < 0 || buffer > 120) throw new Error("Campo inválido: intervalo (0 a 120 min)");
  const name = str(fd, "name");
  if (name.length < 2) throw new Error("Informe o nome do serviço.");
  return { name, description: optStr(fd, "description"), price_cents: cents(fd, "price"), duration_minutes: duration, buffer_minutes: buffer, display_order: num(fd, "display_order") ?? 0 };
}

export async function createServiceAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let id: string | null = null;
  const r = await run(async () => {
    await assertStaff("services.manage");
    const sb = await createClient();
    const row = check(await sb.from("services").insert(fields(fd)).select("id").single()) as { id: string };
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
    const img = await uploadMedia(fd.get("image"), "services");
    const patch: Record<string, unknown> = { ...fields(fd), active: fd.get("active") === "on" };
    if (img) patch.image_path = img;
    if (fd.get("remove_image") === "on") patch.image_path = null;
    check(await sb.from("services").update(patch).eq("id", id));
    check(await sb.rpc("set_service_barbers", { p_service: id, p_barbers: fd.getAll("barber_ids").map(String).map(uuid) }));
  }, { revalidate: ["/admin", "/"], message: "Serviço salvo." });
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
