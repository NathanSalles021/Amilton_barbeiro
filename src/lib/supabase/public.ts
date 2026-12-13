import { createClient as createSbClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, hasSupabaseEnv } from "@/lib/env";
import { isDemoMode } from "@/lib/demo/mode";
import { createDemoClient } from "@/lib/demo/client";

/** Cliente anônimo sem cookies (para páginas públicas cacheáveis). */
export function createPublicClient(): SupabaseClient | null {
  if (isDemoMode()) {
    return createDemoClient({ role: "anon" }) as unknown as SupabaseClient;
  }
  if (!hasSupabaseEnv()) return null;
  return createSbClient(env.supabaseUrl!, env.supabaseAnonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
