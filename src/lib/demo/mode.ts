// Modo demonstração: roda o sistema inteiro no computador, com um PostgreSQL embutido (PGlite),
// sem Supabase. Liga com DEMO_MODE=1 (script `npm run demo`).
// Em desenvolvimento, também liga sozinho quando não há Supabase configurado.
// Em produção (ex.: Hostinger) NUNCA liga sozinho: sem as variáveis do Supabase o site mostra o
// aviso de configuração, em vez de abrir um painel com logins de demonstração conhecidos.
export function isDemoMode(): boolean {
  if (process.env.DEMO_MODE === "1") return true;
  if (process.env.DEMO_MODE === "0") return false;
  if (process.env.NODE_ENV === "production") return false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return !(url && key);
}
export const DEMO_SESSION_COOKIE = "bdm_demo_session";
