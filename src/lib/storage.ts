import { env } from "./env";
/** URL pública de um arquivo do bucket "media" (ou URL absoluta já salva). */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  if (!env.supabaseUrl) return null;
  return `${env.supabaseUrl}/storage/v1/object/public/media/${path}`;
}
