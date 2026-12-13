"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { check, num, optStr, run, str } from "@/lib/admin/run";
import { uploadMedia } from "@/lib/admin/upload";
import type { ActionResult } from "@/lib/types";

const uuid = (v: string) => { if (!z.string().uuid().safeParse(v).success) throw new Error("NOT_FOUND"); return v; };
const RV = ["/admin", "/"];

export async function addGalleryAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff("content.manage");
    const sb = await createClient();
    const files = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 12);
    if (!files.length) throw new Error("Selecione ao menos uma foto.");
    const barber = optStr(fd, "barber_id");
    for (const f of files) {
      const path = await uploadMedia(f, "gallery");
      check(await sb.from("gallery_images").insert({ image_path: path, caption: optStr(fd, "caption"), barber_id: barber ? uuid(barber) : null }));
    }
  }, { revalidate: RV, message: "Fotos adicionadas." });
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
    check(await sb.from("gallery_images").update({ caption: optStr(fd, "caption"), display_order: num(fd, "display_order") ?? 0, published: fd.get("published") === "on" }).eq("id", id));
  }, { revalidate: RV, message: "Galeria atualizada." });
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
