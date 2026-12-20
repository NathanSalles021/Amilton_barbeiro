"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { check, optStr, run, str } from "@/lib/admin/run";
import { removeMedia, uploadMedia } from "@/lib/admin/upload";
import { moveRow } from "@/lib/admin/reorder";
import { localToIso } from "@/lib/format";
import type { ActionResult, BlockKind } from "@/lib/types";

const uuid = (v: string) => { if (!z.string().uuid().safeParse(v).success) throw new Error("NOT_FOUND"); return v; };
const list = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12);

export async function createBarberAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let id: string | null = null;
  const r = await run(async () => {
    await assertStaff("barbers.manage");
    const sb = await createClient();
    const name = str(fd, "name");
    if (name.length < 2) throw new Error("Informe o nome do profissional.");
    // Novo profissional entra no fim da lista do site; fica ATIVO, mas só recebe agendamentos
    // depois de ter serviços e horários definidos (a busca de horários exige os dois).
    const { data: last } = await sb.from("barbers").select("display_order").order("display_order", { ascending: false }).limit(1).maybeSingle();
    const photo = await uploadMedia(fd.get("photo"), "barbers");
    const row = check(await sb.from("barbers").insert({
      name, bio: optStr(fd, "bio"), specialties: list(str(fd, "specialties")), photo_path: photo,
      display_order: (last?.display_order ?? 0) + 10,
    }).select("id").single()) as { id: string };
    id = row.id;
  }, { revalidate: ["/admin", "/"] });
  if (r.ok && id) redirect(`/admin/profissionais/${id}`);
  return r;
}

export async function updateBarberAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    const staff = await assertStaff();
    const id = uuid(str(fd, "id"));
    if (!staff.can("barbers.manage") && staff.barberId !== id) throw new Error("FORBIDDEN");
    const sb = await createClient();
    const { data: old } = await sb.from("barbers").select("photo_path").eq("id", id).maybeSingle();
    const photo = await uploadMedia(fd.get("photo"), "barbers");
    const patch: Record<string, unknown> = {
      name: str(fd, "name"), bio: optStr(fd, "bio"), specialties: list(str(fd, "specialties")),
      instagram_url: optStr(fd, "instagram_url"),
    };
    if (patch.name === "" || String(patch.name).length < 2) throw new Error("Informe o nome do profissional.");
    if (photo) patch.photo_path = photo;
    else if (fd.get("remove_photo") === "on") patch.photo_path = null;
    if (staff.can("barbers.manage")) {
      patch.active = fd.get("active") === "on";
      patch.profile_id = optStr(fd, "profile_id");
    }
    check(await sb.from("barbers").update(patch).eq("id", id));
    if ("photo_path" in patch && old?.photo_path) await removeMedia(old.photo_path);
  }, { revalidate: ["/admin", "/"], message: "Perfil salvo." });
}

export async function moveBarberAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("barbers.manage");
    await moveRow("barbers", uuid(str(fd, "id")), str(fd, "dir") === "up" ? "up" : "down");
  }, { revalidate: ["/admin", "/"], message: "Ordem atualizada." });
}

/** Desativar NÃO exclui: agendamentos e histórico do profissional são preservados. */
export async function toggleBarberAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("barbers.manage");
    const sb = await createClient();
    check(await sb.from("barbers").update({ active: str(fd, "active") === "1" }).eq("id", uuid(str(fd, "id"))));
  }, { revalidate: ["/admin", "/"], message: "Disponibilidade do profissional atualizada." });
}

export async function setBarberServicesAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("barbers.manage");
    const sb = await createClient();
    const ids = fd.getAll("service_ids").map(String).map(uuid);
    check(await sb.rpc("set_barber_services", { p_barber: uuid(str(fd, "id")), p_services: ids }));
  }, { revalidate: ["/admin", "/"], message: "Serviços atualizados." });
}

/** Cada dia: "09:00-12:00, 13:00-19:00" (vazio = folga fixa naquele dia) */
export async function setHoursAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("schedule.manage");
    const rows: { weekday: number; start: string; end: string }[] = [];
    for (let d = 0; d < 7; d++) {
      const raw = str(fd, `day_${d}`);
      if (!raw) continue;
      for (const part of raw.split(/[,;]/).map((x) => x.trim()).filter(Boolean)) {
        const m = part.match(/^(\d{1,2})[:h]?(\d{2})?\s*[-–a]\s*(\d{1,2})[:h]?(\d{2})?$/i);
        if (!m) throw new Error(`Campo inválido: horário "${part}". Use o formato 09:00-18:00.`);
        const start = `${m[1].padStart(2, "0")}:${m[2] ?? "00"}`, end = `${m[3].padStart(2, "0")}:${m[4] ?? "00"}`;
        if (end <= start || end > "24:00") throw new Error(`Campo inválido: horário "${part}".`);
        rows.push({ weekday: d, start, end: end === "24:00" ? "23:59" : end });
      }
    }
    const sb = await createClient();
    check(await sb.rpc("set_working_hours", { p_barber: uuid(str(fd, "id")), p_rows: rows }));
  }, { message: "Horários salvos." });
}

export async function addOverrideAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    const staff = await assertStaff("schedule.manage");
    void staff;
    const sb = await createClient();
    check(await sb.from("schedule_overrides").insert({
      barber_id: uuid(str(fd, "id")), date: str(fd, "date"), start_time: str(fd, "start"), end_time: str(fd, "end"), note: optStr(fd, "note"),
    }));
  }, { message: "Horário excepcional adicionado." });
}

export async function deleteOverrideAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("schedule.manage");
    const sb = await createClient();
    check(await sb.from("schedule_overrides").delete().eq("id", uuid(str(fd, "override_id"))));
  }, { message: "Removido." });
}

export async function addBlockAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    const staff = await assertStaff("schedule.manage");
    const sb = await createClient();
    const barber = optStr(fd, "barber_id");
    const startDate = str(fd, "start_date"), endDate = str(fd, "end_date") || startDate;
    const startTime = str(fd, "start_time") || "00:00", endTime = str(fd, "end_time") || "23:59";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new Error("Campo inválido: data inicial");
    const startsAt = localToIso(startDate, startTime), endsAt = localToIso(endDate, endTime);
    if (endsAt <= startsAt) throw new Error("Campo inválido: o fim deve ser depois do início");
    check(await sb.from("schedule_blocks").insert({
      barber_id: barber ? uuid(barber) : null, kind: str(fd, "kind") as BlockKind,
      starts_at: startsAt, ends_at: endsAt, reason: optStr(fd, "reason"), created_by: staff.userId,
    }));
  }, { message: "Bloqueio adicionado. Pedidos já existentes nesse período não são alterados: revise a agenda." });
}

export async function deleteBlockAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("schedule.manage");
    const sb = await createClient();
    check(await sb.from("schedule_blocks").delete().eq("id", uuid(str(fd, "block_id"))));
  }, { message: "Bloqueio removido." });
}
