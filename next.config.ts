import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

// Origem do Supabase (API, login, imagens do Storage), lida no build
let supabase = "";
try {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin;
} catch { /* URL inválida: fica sem liberar */ }
const supabaseWs = supabase.replace(/^https:/, "wss:");
const turnstile = "https://challenges.cloudflare.com";

/**
 * Content Security Policy: só carrega scripts, estilos, fontes e conexões do próprio site,
 * do Supabase e do captcha (Cloudflare Turnstile). O mapa do Google é o único iframe permitido.
 * 'unsafe-inline' em script-src é exigido pelo Next.js sem nonce (páginas estáticas/cache).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} ${turnstile}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase} https:`.trim(),
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabaseWs} ${turnstile}${isProd ? "" : " ws: http://localhost:*"}`.replace(/\s+/g, " ").trim(),
  `frame-src ${turnstile} https://www.google.com https://google.com https://maps.google.com`,
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // HTTPS obrigatório por 2 anos (inclui subdomínios). Só em produção.
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
];

const nextConfig: NextConfig = {
  // Banco embutido do modo demonstração (WASM): carregado direto do node_modules
  serverExternalPackages: ["@electric-sql/pglite"],
  // Não expõe "X-Powered-By: Next.js"
  poweredByHeader: false,
  // Fotos do site em tamanhos por tela. Os arquivos do Storage têm nome único (UUID) e nunca mudam,
  // então a versão otimizada pode ficar 30 dias em cache.
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: supabase ? [{ protocol: "https", hostname: new URL(supabase).hostname, pathname: "/storage/v1/object/public/**" }] : [],
  },
  experimental: {
    // Uploads por server action: comprovante (até 5 MB) e fotos/galeria do painel (até 8 MB cada).
    // O padrão do Next.js (1 MB) recusaria esses arquivos.
    serverActions: { bodySizeLimit: "20mb" },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Página privada do pedido (link secreto): não indexar
      { source: "/agendamento/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default nextConfig;
