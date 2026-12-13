"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertStaff } from "@/lib/auth";
import { check, optStr, run, str } from "@/lib/admin/run";
import { env } from "@/lib/env";
import { PERMISSIONS, type ActionResult, type AppRole } from "@/lib/types";

async function assertOwner() {
  const s = await assertStaff();
  if (s.role !== "owner") throw new Error("FORBIDDEN");
  return s;
}

export async function inviteUserAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    await assertOwner();
    const email = str(fd, "email").toLowerCase();
    const name = str(fd, "full_name");
    const role = str(fd, "role") as AppRole;
    const password = optStr(fd, "password");
    if (!z.string().email().safeParse(email).success) throw new Error("Campo inválido: e-mail");
    if (name.length < 2) throw new Error("INVALID_NAME");
    if (!["owner", "admin", "barber"].includes(role)) throw new Error("Campo inválido: papel");
    if (password && password.length < 8) throw new Error("Campo inválido: senha (mínimo 8 caracteres)");

    const admin = createAdminClient();
    const res = password
      ? await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } })
      : await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${env.siteUrl}/auth/callback?next=/admin/nova-senha`, data: { full_name: name } });
    if (res.error || !res.data.user) throw new Error(res.error?.message?.includes("already") ? "Já existe um usuário com esse e-mail." : "Não foi possível criar o usuário.");
    // O perfil é criado com a sessão do proprietário (RLS: somente owner)
    const sb = await createClient();
    check(await sb.from("profiles").insert({ id: res.data.user.id, full_name: name, email, role }));
    const barberId = optStr(fd, "barber_id");
    if (role === "barber" && barberId) check(await sb.from("barbers").update({ profile_id: res.data.user.id }).eq("id", barberId));
  }, { message: "Usuário criado." });
}

export async function updateMemberAction(_: ActionResult | null, fd: FormData) {
  return run(async () => {
    const me = await assertOwner();
    const id = str(fd, "id");
    if (!z.string().uuid().safeParse(id).success) throw new Error("NOT_FOUND");
    const role = str(fd, "role") as AppRole;
    const active = fd.get("active") === "on";
    if (id === me.userId && (role !== "owner" || !active)) throw new Error("Você não pode remover seu próprio acesso de proprietário.");
    const sb = await createClient();
    check(await sb.from("profiles").update({ role, active, full_name: str(fd, "full_name") }).eq("id", id));
    const perms = role === "admin" ? fd.getAll("perms").map(String).filter((p) => (PERMISSIONS as readonly string[]).includes(p)) : [];
    check(await sb.rpc("set_admin_permissions", { p_profile: id, p_perms: perms }));
  }, { message: "Acesso atualizado." });
}
