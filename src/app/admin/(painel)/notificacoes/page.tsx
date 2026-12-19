import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { NotificationItem, type NotificationView } from "@/components/admin/notification-item";
import { whatsappConfigured } from "@/lib/notifications/whatsapp";
import { env } from "@/lib/env";
import Link from "next/link";

export const metadata = { title: "Notificações" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff();
  const { status = "queued" } = await searchParams;
  const sb = await createClient();
  let q = sb.from("notifications").select("*, customer:customers(name), appointment:appointments(public_token)").order("created_at", { ascending: false }).limit(100);
  if (status !== "all") q = q.eq("status", status);
  const { data } = await q;
  const auto = whatsappConfigured();
  const tabs = [["queued", "Na fila"], ["sent", "Enviadas"], ["failed", "Falharam"], ["all", "Todas"]];
  return (
    <>
      <PageHeader title="Notificações" description="Mensagens para clientes sobre solicitações, aprovações, alterações e lembretes." />
      <Card className="mb-5 text-sm">
        {auto
          ? <p>Envio automático pelo <strong>WhatsApp Business (Cloud API)</strong> está ativo. Mensagens sem modelo aprovado ficam na fila para envio manual.</p>
          : <p>O envio automático pelo WhatsApp <strong>ainda não está configurado</strong>. Use <em>Abrir no WhatsApp</em> para enviar cada mensagem pelo seu celular e depois marque como enviada. Veja o README para ativar a API oficial.</p>}
      </Card>
      <nav className="mb-4 flex gap-2 text-sm">
        {tabs.map(([k, l]) => (
          <Link key={k} href={`?status=${k}`} className={`inline-flex min-h-11 items-center rounded-lg px-3 desk:min-h-9 ${status === k ? "bg-gold/15 text-gold-light" : "text-smoke hover:text-bone"}`}>{l}</Link>
        ))}
      </nav>
      {!data?.length ? <EmptyState title="Nada por aqui" text="Nenhuma notificação neste filtro." /> : (
        <ul className="space-y-3">
          {data.map((n) => {
            const token = (Array.isArray(n.appointment) ? n.appointment[0] : n.appointment)?.public_token;
            const c = Array.isArray(n.customer) ? n.customer[0] : n.customer;
            return <NotificationItem key={n.id} n={{ ...(n as NotificationView), customer_name: c?.name }} statusLink={token ? `${env.siteUrl}/agendamento/${token}` : undefined} />;
          })}
        </ul>
      )}
    </>
  );
}
