"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { assertStaff } from "@/lib/auth";
import { check, run, str } from "@/lib/admin/run";
import { dispatchQueued } from "@/lib/notifications/dispatch";
import type { ActionResult } from "@/lib/types";

export async function markSentAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertStaff();
    const id = str(fd, "id");
    if (!z.string().uuid().safeParse(id).success) throw new Error("NOT_FOUND");
    const sb = await createClient();
    check(await sb.rpc("mark_notification_sent_manually", { p_id: id }));
  }, { message: "Marcada como enviada." });
}

export async function dispatchNowAction(): Promise<ActionResult> {
  return run(async () => {
    await assertStaff("appointments.manage");
    const r = await dispatchQueued();
    return r;
  }, { message: "Envio automático executado." });
}
