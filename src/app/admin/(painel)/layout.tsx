import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Sidebar, type NavItem } from "@/components/admin/sidebar";
import { signOut } from "../login/actions";
import { Toaster } from "@/components/ui/action-form";
import { adminAccessMode } from "@/lib/security/admin-access";
import { isDemoMode } from "@/lib/demo/mode";

export const metadata: Metadata = { title: { default: "Painel", template: "%s | Painel dos Mano" }, robots: { index: false } };
export const dynamic = "force-dynamic";

const ROLE_LABEL = { owner: "Proprietário", admin: "Administrador", barber: "Barbeiro" } as const;

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const sb = await createClient();
  const { count: pending } = await sb.from("appointments").select("id", { count: "exact", head: true }).eq("status", "pending");
  const { count: queued } = await sb.from("notifications").select("id", { count: "exact", head: true }).eq("status", "queued");

  const items: NavItem[] = [
    { href: "/admin", label: "Dashboard", icon: "dashboard" },
    ...(staff.can("appointments.manage") ? [{ href: "/admin/solicitacoes", label: "Solicitações", icon: "requests" as const, badge: pending ?? 0 }] : []),
    { href: "/admin/agenda", label: staff.can("appointments.manage") ? "Agenda" : "Minha agenda", icon: "calendar" },
    ...(staff.can("barbers.manage") || staff.can("schedule.manage") ? [{ href: "/admin/profissionais", label: "Profissionais", icon: "barbers" as const }] : []),
    { href: "/admin/clientes", label: staff.can("customers.manage") || staff.can("appointments.manage") ? "Clientes" : "Meus clientes", icon: "customers" },
    ...(staff.can("services.manage") ? [{ href: "/admin/servicos", label: "Serviços", icon: "services" as const }] : []),
    ...(staff.can("schedule.manage") ? [{ href: "/admin/bloqueios", label: "Folgas e feriados", icon: "blocks" as const }] : []),
    ...(staff.can("finance.view") ? [{ href: "/admin/financeiro", label: "Financeiro", icon: "finance" as const }] : []),
    ...(staff.can("coupons.manage") ? [{ href: "/admin/cupons", label: "Cupons", icon: "coupons" as const }] : []),
    ...(staff.can("content.manage") ? [
      { href: "/admin/site", label: "Personalização do site", icon: "site" as const },
      { href: "/admin/conteudo", label: "Galeria e avaliações", icon: "content" as const },
    ] : []),
    { href: "/admin/notificacoes", label: "Notificações", icon: "notifications", badge: queued ?? 0 },
    ...(staff.role === "owner" ? [{ href: "/admin/equipe", label: "Equipe e permissões", icon: "team" as const }] : []),
    ...(staff.can("settings.manage") ? [{ href: "/admin/configuracoes", label: "Informações e regras", icon: "info" as const }] : []),
    ...(staff.role === "owner" ? [{ href: "/admin/auditoria", label: "Histórico de alterações", icon: "audit" as const }] : []),
  ];

  return (
    <div className="min-h-dvh bg-ink">
      <Sidebar items={items} userName={staff.name} roleLabel={ROLE_LABEL[staff.role]} signOut={signOut} />
      {/* pb: espaço para a navegação inferior fixa do celular */}
      <main className="mx-auto min-w-0 max-w-[90rem] px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:ml-64 lg:px-8 lg:py-8">
        {adminAccessMode() === "dev-open" && (
          <p className="mb-4 rounded-xl border border-sky-400/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-100" role="note">
            <strong>Acesso de desenvolvimento sem senha.</strong> {isDemoMode() ? "Banco de demonstração local (dados fictícios)." : "Os dados são os reais do Supabase: o que for salvo aparece no site."} Em produção este acesso não existe.
          </p>
        )}
        {children}
      </main>
      <Toaster />
    </div>
  );
}
