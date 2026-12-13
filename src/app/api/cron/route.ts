import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dispatchQueued } from "@/lib/notifications/dispatch";

/**
 * Rotina periódica (Vercel Cron): libera retenções vencidas, expira pedidos,
 * enfileira lembretes e envia notificações pendentes (se o WhatsApp estiver configurado).
 * Protegida por CRON_SECRET (Authorization: Bearer <segredo>).
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();
  const expire = await admin.rpc("release_expired_holds");
  const reminders = await admin.rpc("enqueue_reminders");
  const sent = await dispatchQueued(undefined, 100);
  return NextResponse.json({
    ok: !expire.error && !reminders.error,
    reminders_queued: reminders.data ?? 0,
    notifications: sent,
    errors: [expire.error?.message, reminders.error?.message].filter(Boolean),
  });
}
