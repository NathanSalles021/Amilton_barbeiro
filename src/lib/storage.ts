import { env } from "./env";
import { isDemoMode } from "./demo/mode";
/** URL pública de um arquivo do bucket "media" (ou URL absoluta já salva). */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  if (isDemoMode()) return `/api/demo-files/media/${path}`;
  if (!env.supabaseUrl) return null;
  return `${env.supabaseUrl}/storage/v1/object/public/media/${path}`;
}
