import Image, { type ImageProps } from "next/image";

// Origem pública do Storage do Supabase (a mesma liberada em next.config.ts › images.remotePatterns)
const STORAGE = (() => {
  try { return process.env.NEXT_PUBLIC_SUPABASE_URL ? `${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin}/storage/v1/object/public/` : null; }
  catch { return null; }
})();

/**
 * Foto do site com tamanho certo para cada tela (srcset gerado pelo Next.js, em WebP/AVIF).
 * No celular, a imagem principal e as miniaturas deixam de baixar o arquivo grande inteiro.
 * Só otimiza o que vem do Storage do projeto ou do próprio site; qualquer outro endereço é
 * exibido como está (o otimizador recusaria hosts não liberados).
 */
export function Photo({ src, ...props }: Omit<ImageProps, "src"> & { src: string }) {
  const optimizable = src.startsWith("/") || (STORAGE !== null && src.startsWith(STORAGE));
  return <Image src={src} unoptimized={!optimizable} {...props} />;
}
