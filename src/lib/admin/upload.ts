import "server-only";
import { createClient } from "@/lib/supabase/server";

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };

/** Envia uma imagem ao bucket público "media" usando a sessão do usuário (RLS de storage). */
export async function uploadMedia(file: FormDataEntryValue | null, folder: string): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 8 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 8 MB).");
  const ext = EXT[file.type];
  if (!ext) throw new Error("Formato de imagem não suportado (use JPG, PNG ou WEBP).");
  const sb = await createClient();
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from("media").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw error;
  return path;
}
