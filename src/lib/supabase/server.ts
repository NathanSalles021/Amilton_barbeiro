import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env, hasSupabaseEnv } from "@/lib/env";
import { isDemoMode } from "@/lib/demo/mode";
import { createDemoClient } from "@/lib/demo/client";

/** Cliente Supabase com a sessão do usuário (respeita RLS). */
export async function createClient(): Promise<SupabaseClient> {
  if (!hasSupabaseEnv()) throw new Error("SUPABASE_NOT_CONFIGURED");
  const cookieStore = await cookies();
  if (isDemoMode()) {
    return createDemoClient({ cookies: cookieStore }) as unknown as SupabaseClient;
  }
  return createServerClient(env.supabaseUrl!, env.supabaseAnonKey!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Chamado de um Server Component: o middleware renova a sessão.
        }
      },
    },
  });
}
