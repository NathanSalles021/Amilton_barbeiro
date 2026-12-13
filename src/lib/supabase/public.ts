import { createClient as createSbClient } from "@supabase/supabase-js";
import { env, hasSupabaseEnv } from "@/lib/env";

/** Cliente anônimo sem cookies (para páginas públicas cacheáveis). */
export function createPublicClient() {
  if (!hasSupabaseEnv()) return null;
  return createSbClient(env.supabaseUrl!, env.supabaseAnonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
