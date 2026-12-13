import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Cliente com service role. SOMENTE no servidor. Ignora RLS:
 * use apenas para upload de comprovantes, convites de usuários e rotinas agendadas.
 */
export function createAdminClient() {
  if (!env.supabaseUrl || !env.serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_NOT_CONFIGURED");
  return createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
