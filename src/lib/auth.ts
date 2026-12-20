import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import { adminAccessMode, isDevAccount } from "./security/admin-access";
import { PERMISSIONS, type AppRole, type Permission } from "./types";

export interface Staff {
  userId: string;
  name: string;
  email: string | null;
  role: AppRole;
  barberId: string | null;
  perms: Set<Permission>;
  can: (p: Permission) => boolean;
}

/** Carrega o usuário da equipe logado (ou null). Cacheado por requisição. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const mode = adminAccessMode();
  // Produção bloqueada: ninguém entra no painel (nem com sessão válida)
  if (mode === "locked") return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles").select("id, full_name, email, role, active").eq("id", user.id).maybeSingle();
  if (!profile || !profile.active) return null;
  // A conta técnica de desenvolvimento só vale no acesso de desenvolvimento local
  if (isDevAccount(profile.email ?? user.email) && mode !== "dev-open") return null;

  let perms = new Set<Permission>();
  if (profile.role === "owner") perms = new Set(PERMISSIONS);
  else if (profile.role === "admin") {
    const { data } = await supabase.from("admin_permissions").select("permission").eq("profile_id", user.id);
    perms = new Set((data ?? []).map((r) => r.permission as Permission));
  }
  const { data: barber } = await supabase.from("barbers").select("id").eq("profile_id", user.id).maybeSingle();
  return {
    userId: user.id,
    name: profile.full_name,
    email: profile.email,
    role: profile.role as AppRole,
    barberId: barber?.id ?? null,
    perms,
    can: (p) => perms.has(p),
  };
});

/** Exige login da equipe (e opcionalmente uma permissão) em páginas do painel. */
export async function requireStaff(perm?: Permission): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect("/admin/login");
  if (perm && !staff.can(perm)) redirect("/admin?erro=permissao");
  return staff;
}

/** Para server actions: retorna o staff ou lança FORBIDDEN. */
export async function assertStaff(perm?: Permission): Promise<Staff> {
  const staff = await getStaff();
  if (!staff || (perm && !staff.can(perm))) throw new Error("FORBIDDEN");
  return staff;
}
