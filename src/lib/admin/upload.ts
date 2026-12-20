import "server-only";
import { createClient } from "@/lib/supabase/server";
import { sniffFileType } from "@/lib/security/file-type";

/**
 * Pastas do bucket público "media" (Supabase Storage). Cada tipo de imagem fica separado:
 *   logo/      logotipo
 *   home/      imagens da página inicial (principal, "sobre", fundo da chamada final)
 *   barbers/   fotos de perfil dos profissionais
 *   services/  fotos dos serviços
 *   gallery/   galeria de trabalhos
 */
export type MediaFolder = "logo" | "home" | "barbers" | "services" | "gallery";

/** Maior lado (px) após a otimização, por pasta. */
const MAX_SIDE: Record<MediaFolder, number> = { logo: 800, home: 2400, barbers: 1400, services: 1200, gallery: 1800 };
const MAX_INPUT = 12 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };

/**
 * Reduz e converte para WebP (corrige a rotação de fotos de celular e remove metadados como GPS).
 * Se o otimizador não estiver disponível no servidor, envia o arquivo original já validado.
 */
async function optimize(file: File, folder: MediaFolder): Promise<{ body: Blob; type: string; ext: string } | null> {
  try {
    const sharp = (await import("sharp")).default;
    const side = MAX_SIDE[folder];
    const out = await sharp(Buffer.from(await file.arrayBuffer()), { failOn: "error", limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
      .webp({ quality: folder === "logo" ? 90 : 80, alphaQuality: 90, effort: 4 })
      .toBuffer();
    return { body: new Blob([new Uint8Array(out)], { type: "image/webp" }), type: "image/webp", ext: "webp" };
  } catch (e) {
    if (e instanceof Error && /unsupported|corrupt|Input|bad/i.test(e.message)) throw new Error("Não foi possível ler a imagem. Tente outro arquivo (JPG, PNG ou WEBP).");
    return null; // otimizador indisponível: segue com o original
  }
}

/** Valida (tipo real pelo conteúdo, tamanho), otimiza e envia ao bucket "media". Retorna o caminho salvo. */
export async function uploadMedia(file: FormDataEntryValue | null, folder: MediaFolder): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_INPUT) throw new Error("Imagem muito grande (máx. 12 MB).");
  const real = await sniffFileType(file); // não confia no tipo/extensão enviados pelo navegador
  const ext = real ? EXT[real] : undefined;
  if (!real || !ext) throw new Error("Formato de imagem não suportado (use JPG, PNG ou WEBP).");

  const opt = await optimize(file, folder);
  const body = opt?.body ?? file;
  const type = opt?.type ?? real;
  if (body.size > 8 * 1024 * 1024) throw new Error("Imagem muito grande mesmo após otimizar (máx. 8 MB).");

  const sb = await createClient();
  const path = `${folder}/${crypto.randomUUID()}.${opt?.ext ?? ext}`;
  const { error } = await sb.storage.from("media").upload(path, body, { contentType: type, cacheControl: "31536000" });
  if (error) throw error;
  return path;
}

/** Remove arquivos antigos do bucket (ao trocar ou excluir uma imagem). Ignora URLs externas. */
export async function removeMedia(...paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p) && !/^https?:\/\//.test(p!));
  if (!list.length) return;
  const sb = await createClient();
  await sb.storage.from("media").remove(list);
}
