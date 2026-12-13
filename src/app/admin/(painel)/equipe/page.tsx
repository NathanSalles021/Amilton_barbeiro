import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBarbers } from "@/lib/admin/queries";
import { Card, PageHeader } from "@/components/ui/card";
import { InviteForm, MemberForm } from "./forms";

export const metadata = { title: "Equipe e permissões" };

export default async function TeamPage() {
  const staff = await requireStaff();
  if (staff.role !== "owner") redirect("/admin?erro=permissao");
  const sb = await createClient();
  const [{ data: members }, { data: perms }, barbers] = await Promise.all([
    sb.from("profiles").select("id, full_name, email, role, active").order("role").order("full_name"),
    sb.from("admin_permissions").select("profile_id, permission"),
    listBarbers(),
  ]);
  const linked = new Map(barbers.filter((b) => b.profile_id).map((b) => [b.profile_id!, b.name]));
  return (
    <>
      <PageHeader title="Equipe e permissões" description="Proprietário tem acesso total. Administradores têm as permissões marcadas. Barbeiros veem só a própria agenda, clientes e desempenho." />
      <Card className="mb-6"><h2 className="mb-3 font-semibold">Novo acesso</h2><InviteForm barbers={barbers.filter((b) => !b.profile_id).map((b) => ({ id: b.id, name: b.name }))} /></Card>
      <ul className="space-y-3">
        {(members ?? []).map((m) => (
          <li key={m.id}>
            <Card>
              <p className="mb-3 text-sm text-smoke">{m.email}{linked.get(m.id) ? ` · vinculado a ${linked.get(m.id)}` : m.role === "barber" ? " · sem profissional vinculado" : ""}</p>
              <MemberForm m={m} isSelf={m.id === staff.userId} perms={(perms ?? []).filter((p) => p.profile_id === m.id).map((p) => p.permission)} />
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
