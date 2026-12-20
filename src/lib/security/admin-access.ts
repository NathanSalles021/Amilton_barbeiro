import "server-only";
import { isDemoMode } from "@/lib/demo/mode";

/**
 * Como o painel /admin pode ser acessado neste ambiente. Decidido SOMENTE no servidor, por
 * variáveis sem prefixo NEXT_PUBLIC_ (não vão para o navegador e não podem ser alteradas por ele).
 *
 *  - "dev-open": desenvolvimento local (`npm run dev`) com ADMIN_DEV_ACCESS=1. O painel abre sem
 *    pedir senha: o servidor cria uma sessão REAL do Supabase Auth para a conta técnica de
 *    desenvolvimento (veja /admin/acesso-dev). RLS, permissões e auditoria continuam valendo.
 *  - "locked":   produção sem ADMIN_PANEL_ENABLED=1. O painel fica bloqueado até a autenticação
 *    definitiva (fase 2) ser liberada.
 *  - "login":    exige login normal da equipe (produção liberada ou desenvolvimento sem a flag).
 *
 * `next build`/`next start` sempre rodam com NODE_ENV=production, então ADMIN_DEV_ACCESS nunca
 * abre o painel num servidor de produção, mesmo que alguém cadastre a variável na hospedagem.
 */
export type AdminAccessMode = "dev-open" | "login" | "locked";

export function adminAccessMode(): AdminAccessMode {
  const dev = process.env.NODE_ENV === "development";
  if (dev && process.env.ADMIN_DEV_ACCESS === "1") return "dev-open";
  // O modo demonstração (banco embutido, dados fictícios) mantém o login de demonstração
  if (!dev && !isDemoMode() && process.env.ADMIN_PANEL_ENABLED !== "1") return "locked";
  return "login";
}

/** Conta técnica usada só pelo acesso de desenvolvimento. Domínio .invalid: não recebe e-mail. */
export const DEV_ACCOUNT_EMAIL = "acesso-dev@barbeariadosmano.invalid";
export const DEV_ACCOUNT_NAME = "Acesso de desenvolvimento";

export function isDevAccount(email: string | null | undefined): boolean {
  return (email ?? "").toLowerCase().endsWith("@barbeariadosmano.invalid");
}

/** Endereço local ou de rede interna (para testar no celular pela rede de casa). */
export function isPrivateHost(host: string | null): boolean {
  if (!host) return false;
  const h = host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "").toLowerCase();
  return h === "localhost" || h === "::1" || /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)
    || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h.endsWith(".local");
}
