import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { isDemoMode } from "@/lib/demo/mode";
import { createDemoClient } from "@/lib/demo/client";

/**
 * Cliente com service role. SOMENTE no servidor. Ignora RLS:
 * use apenas para upload de comprovantes, convites de usuários e rotinas agendadas.
 */
export function createAdminClient(): SupabaseClient {
  if (isDemoMode()) {
    return createDemoClient({ role: "service_role" }) as unknown as SupabaseClient;
  }
  if (!env.supabaseUrl || !env.serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_NOT_CONFIGURED");
  return createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
