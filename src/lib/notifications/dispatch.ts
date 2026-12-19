import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { sendWhatsAppTemplate, templateFor, whatsappConfigured } from "./whatsapp";

type Row = { id: string; type: string; to_phone: string; body: string; attempts: number };

/** Envia notificações na fila pela API do WhatsApp (se configurada). Nunca simula envio. */
export async function dispatchQueued(filter?: { appointmentId?: string }, limit = 50): Promise<{ sent: number; failed: number; skipped: number }> {
  const out = { sent: 0, failed: 0, skipped: 0 };
  if (!whatsappConfigured() || !env.serviceRoleKey) return out;
  const admin = createAdminClient();
  let q = admin.from("notifications").select("id, type, to_phone, body, attempts").eq("status", "queued").lt("attempts", 5).order("created_at").limit(limit);
  if (filter?.appointmentId) q = q.eq("appointment_id", filter.appointmentId);
  const { data } = await q;
  for (const n of (data ?? []) as Row[]) {
    const template = templateFor(n.type);
    if (!template) { out.skipped++; continue; }
    try {
      const r = await sendWhatsAppTemplate(n.to_phone, template, n.body);
      await admin.from("notifications").update({ status: "sent", sent_at: new Date().toISOString(), sent_via: "whatsapp_cloud_api", provider_message_id: r.id, attempts: n.attempts + 1 }).eq("id", n.id);
      out.sent++;
    } catch (e) {
      const attempts = n.attempts + 1;
      await admin.from("notifications").update({ status: attempts >= 5 ? "failed" : "queued", attempts, last_error: String((e as Error).message).slice(0, 500) }).eq("id", n.id);
      out.failed++;
    }
  }
  return out;
}

export async function dispatchForAppointment(appointmentId: string) {
  try { await dispatchQueued({ appointmentId }); } catch (e) { console.error("[notificações]", e); }
}
