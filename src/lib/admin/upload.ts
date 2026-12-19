import "server-only";
import { createClient } from "@/lib/supabase/server";
import { sniffFileType } from "@/lib/security/file-type";

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };

/** Envia uma imagem ao bucket público "media" usando a sessão do usuário (RLS de storage). */
export async function uploadMedia(file: FormDataEntryValue | null, folder: string): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 8 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 8 MB).");
  // Tipo real pelo conteúdo (não confia no tipo/extensão enviados pelo navegador)
  const real = await sniffFileType(file);
  const ext = real ? EXT[real] : undefined;
  if (!real || !ext) throw new Error("Formato de imagem não suportado (use JPG, PNG ou WEBP).");
  const sb = await createClient();
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from("media").upload(path, file, { contentType: real, cacheControl: "31536000" });
  if (error) throw error;
  return path;
}
