// Modo demonstração: roda o sistema inteiro no computador, com um PostgreSQL embutido (PGlite),
// sem Supabase. Liga com DEMO_MODE=1 (script `npm run demo`) ou quando não há Supabase configurado.
export function isDemoMode(): boolean {
  if (process.env.DEMO_MODE === "1") return true;
  if (process.env.DEMO_MODE === "0") return false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return !(url && key);
}
export const DEMO_SESSION_COOKIE = "bdm_demo_session";
