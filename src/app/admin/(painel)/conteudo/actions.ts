"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { check, num, optStr, run, str } from "@/lib/admin/run";
import { removeMedia, uploadMedia } from "@/lib/admin/upload";
import { moveRow } from "@/lib/admin/reorder";
import type { ActionResult } from "@/lib/types";

const uuid = (v: string) => { if (!z.string().uuid().safeParse(v).success) throw new Error("NOT_FOUND"); return v; };
const RV = ["/admin", "/"];
const galleryFields = (fd: FormData) => {
  const barber = optStr(fd, "barber_id");
  return { caption: optStr(fd, "caption"), description: optStr(fd, "description"), barber_id: barber ? uuid(barber) : null };
};

export async function addGalleryAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("content.manage");
    const sb = await createClient();
    const files = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 12);
    if (!files.length) throw new Error("Selecione ao menos uma foto.");
    const published = fd.get("published") === "on";
    const { data: last } = await sb.from("gallery_images").select("display_order").order("display_order", { ascending: false }).limit(1).maybeSingle();
    let order = (last?.display_order ?? 0) + 10;
    for (const f of files) {
      const path = await uploadMedia(f, "gallery");
      check(await sb.from("gallery_images").insert({ image_path: path, ...galleryFields(fd), published, display_order: order }));
      order += 10;
    }
    return published;
  }, { revalidate: RV, message: "Fotos enviadas." });
}

export async function updateGalleryAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("content.manage");
    const sb = await createClient();
    const id = uuid(str(fd, "id"));
    if (fd.get("delete") === "1") {
      const { data } = await sb.from("gallery_images").select("image_path").eq("id", id).maybeSingle();
      check(await sb.from("gallery_images").delete().eq("id", id));
      if (data?.image_path) await sb.storage.from("media").remove([data.image_path]);
      return;
    }
    const { data: old } = await sb.from("gallery_images").select("image_path").eq("id", id).maybeSingle();
    const img = await uploadMedia(fd.get("image"), "gallery"); // trocar a foto mantém título, ordem e status
    const patch: Record<string, unknown> = { ...galleryFields(fd), published: fd.get("published") === "on" };
    if (img) patch.image_path = img;
    check(await sb.from("gallery_images").update(patch).eq("id", id));
    if (img && old?.image_path) await removeMedia(old.image_path);
  }, { revalidate: RV, message: "Foto atualizada." });
}

export async function moveGalleryAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("content.manage");
    await moveRow("gallery_images", uuid(str(fd, "id")), str(fd, "dir") === "up" ? "up" : "down");
  }, { revalidate: RV, message: "Ordem atualizada." });
}

export async function toggleGalleryAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("content.manage");
    const sb = await createClient();
    check(await sb.from("gallery_images").update({ published: str(fd, "active") === "1" }).eq("id", uuid(str(fd, "id"))));
  }, { revalidate: RV, message: "Visibilidade da foto atualizada." });
}

export async function addReviewAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("content.manage");
    const sb = await createClient();
    const rating = num(fd, "rating");
    if (rating !== null && (rating < 1 || rating > 5)) throw new Error("Campo inválido: nota (1 a 5)");
    const author = str(fd, "author_name"), body = str(fd, "body"), source = str(fd, "source");
    if (!author || !body || !source) throw new Error("Informe autor, texto e fonte da avaliação.");
    check(await sb.from("reviews").insert({ author_name: author, body, source, rating, source_url: optStr(fd, "source_url"), review_date: optStr(fd, "review_date") }));
  }, { revalidate: RV, message: "Avaliação adicionada." });
}

export async function updateReviewAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("content.manage");
    const sb = await createClient();
    const id = uuid(str(fd, "id"));
    if (fd.get("delete") === "1") { check(await sb.from("reviews").delete().eq("id", id)); return; }
    check(await sb.from("reviews").update({ published: fd.get("published") === "on" }).eq("id", id));
  }, { revalidate: RV, message: "Avaliação atualizada." });
}
