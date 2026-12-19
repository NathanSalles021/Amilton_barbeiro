import "server-only";
import { clientIp } from "./rate-limit";

/**
 * Cloudflare Turnstile (captcha invisível). Só fica ativo quando as duas chaves existem:
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY (navegador) e TURNSTILE_SECRET_KEY (servidor).
 */
export const turnstileEnabled = () =>
  Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY);

export const TURNSTILE_FIELD = "cf-turnstile-response";
const FAIL = "Não foi possível confirmar que você não é um robô. Recarregue a página e tente novamente.";

/** Confere o token do Turnstile. Retorna mensagem de erro, ou null se estiver tudo certo (ou desativado). */
export async function verifyTurnstile(token: unknown): Promise<string | null> {
  if (!turnstileEnabled()) return null;
  if (typeof token !== "string" || !token || token.length > 2048) return FAIL;
  try {
    const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token });
    const ip = await clientIp();
    if (ip !== "unknown") body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", body, cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (data.success) return null;
    console.warn("[turnstile] recusado", data["error-codes"]);
    return FAIL;
  } catch (e) {
    console.error("[turnstile] falha ao verificar", e);
    return FAIL;
  }
}
