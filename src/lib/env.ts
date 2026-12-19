import { isDemoMode } from "./demo/mode";

// Chave pública do Supabase: aceita a nova "publishable" (sb_publishable_...) ou a legada "anon".
// A chave secreta (sb_secret_... ou service_role legada) só existe no servidor.
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  serviceRoleKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
  // Sem barra no final (links montados como `${siteUrl}/rota`)
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, ""),
};
/** Há banco disponível: Supabase configurado ou modo demonstração (banco embutido). */
export const hasSupabaseEnv = () => isDemoMode() || Boolean(env.supabaseUrl && env.supabaseAnonKey);
