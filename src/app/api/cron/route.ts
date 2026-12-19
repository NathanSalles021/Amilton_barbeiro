import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dispatchQueued } from "@/lib/notifications/dispatch";

export const dynamic = "force-dynamic";

function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Aceita o segredo no cabeçalho `Authorization: Bearer <segredo>` ou em `?key=<segredo>`. */
function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const key = req.nextUrl.searchParams.get("key") ?? "";
  return same(header, `Bearer ${secret}`) || same(key, secret);
}

/**
 * Rotina periódica: libera retenções vencidas, expira pedidos, enfileira lembretes e envia
 * notificações pendentes (se o WhatsApp estiver configurado). Protegida por CRON_SECRET.
 * Na Hostinger, é chamada pelo agendador interno (INTERNAL_CRON_MINUTES, ver instrumentation.ts)
 * ou por um Cron Job do hPanel (curl/wget).
 */
async function run(req: NextRequest) {
  if (!authorized(req)) {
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

export const GET = run;
export const POST = run;
