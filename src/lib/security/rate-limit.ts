import "server-only";
import { headers } from "next/headers";

/**
 * Limite de tentativas em memória (janela fixa), por ação + IP (+ chave extra, como o e-mail).
 * Suficiente para um único processo Node (Hostinger Node.js Web App / PM2 com 1 instância).
 * Com várias instâncias, cada uma conta separado: troque por um armazenamento compartilhado (ex.: Redis).
 */
type Bucket = { count: number; resetAt: number };
const g = globalThis as unknown as { __bdmRate?: Map<string, Bucket> };
const store = (g.__bdmRate ??= new Map());

let lastSweep = 0;
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, b] of store) if (b.resetAt <= now) store.delete(k);
}

/** IP do visitante. Atrás do proxy da Hostinger/Nginx, o IP real vem nos cabeçalhos do proxy. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const direct = h.get("cf-connecting-ip") || h.get("x-real-ip");
  if (direct) return direct.trim();
  // O proxy confiável acrescenta o IP real no FIM do X-Forwarded-For; o começo pode ser forjado.
  const xff = h.get("x-forwarded-for");
  if (xff) return xff.split(",").map((s) => s.trim()).filter(Boolean).pop() ?? "unknown";
  return "unknown";
}

export type Limit = { limit: number; windowSec: number };

export const LIMITS = {
  login: { limit: 5, windowSec: 15 * 60 },          // por IP + e-mail
  loginIp: { limit: 20, windowSec: 15 * 60 },       // por IP (vários e-mails)
  passwordReset: { limit: 3, windowSec: 15 * 60 },
  magicLink: { limit: 3, windowSec: 15 * 60 },
  booking: { limit: 5, windowSec: 60 * 60 },
  coupon: { limit: 10, windowSec: 10 * 60 },
  slots: { limit: 60, windowSec: 60 },
  receipt: { limit: 10, windowSec: 60 * 60 },
  bookingLink: { limit: 20, windowSec: 15 * 60 },   // aceitar sugestão / cancelar pelo link
} satisfies Record<string, Limit>;

/** Conta uma tentativa. Retorna ok=false quando o limite foi atingido (com segundos até liberar). */
export async function rateLimit(action: keyof typeof LIMITS | string, cfg: Limit, extra = ""): Promise<{ ok: boolean; retryAfter: number }> {
  const now = Date.now();
  sweep(now);
  const key = `${action}:${await clientIp()}:${extra.toLowerCase()}`;
  let b = store.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + cfg.windowSec * 1000 };
    store.set(key, b);
  }
  b.count++;
  return { ok: b.count <= cfg.limit, retryAfter: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
}

export function tooManyMessage(retryAfter: number) {
  const min = Math.ceil(retryAfter / 60);
  return `Muitas tentativas. Aguarde ${min <= 1 ? "1 minuto" : `${min} minutos`} e tente novamente.`;
}

/** Atalho: retorna a mensagem de erro se o limite estourou, ou null se pode seguir. */
export async function checkLimit(action: keyof typeof LIMITS, extra = ""): Promise<string | null> {
  const r = await rateLimit(action, LIMITS[action], extra);
  return r.ok ? null : tooManyMessage(r.retryAfter);
}
