import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_SESSION_COOKIE, isDemoMode } from "@/lib/demo/mode";

const AUTH_PATHS = ["/admin", "/minha-conta", "/agendar"];
// Rotas do /admin que não exigem sessão: o login e o acesso de desenvolvimento (que responde 404 fora do dev)
const isOpenAdminPath = (p: string) => p.startsWith("/admin/login") || p === "/admin/acesso-dev";

/** HTTPS obrigatório em produção: o proxy da hospedagem informa o protocolo original em X-Forwarded-Proto. */
function forceHttps(request: NextRequest): NextResponse | null {
  if (process.env.NODE_ENV !== "production" || process.env.FORCE_HTTPS === "0") return null;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (proto !== "http") return null; // chamada interna (sem proxy) ou já em HTTPS
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return null;
  // Acesso direto ao próprio servidor (agendador interno, testes): o Next.js preenche
  // X-Forwarded-Proto=http sozinho, então não é sinal de visitante sem HTTPS.
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) return null;
  const url = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${host}`);
  return NextResponse.redirect(url, 308);
}

export async function middleware(request: NextRequest) {
  const https = forceHttps(request);
  if (https) return https;

  const path = request.nextUrl.pathname;
  if (!AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return NextResponse.next();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  if (isDemoMode()) {
    // Demonstração: a sessão é um cookie assinado, conferido no servidor (requireStaff)
    if (path.startsWith("/admin") && !isOpenAdminPath(path) && !request.cookies.get(DEMO_SESSION_COOKIE)?.value) {
      const login = request.nextUrl.clone();
      login.pathname = "/admin/login";
      login.searchParams.set("next", path);
      return NextResponse.redirect(login);
    }
    return response;
  }
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();

  if (path.startsWith("/admin") && !isOpenAdminPath(path) && !user) {
    const login = request.nextUrl.clone();
    login.pathname = "/admin/login";
    login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }
  return response;
}

// Todas as rotas (para o redirecionamento HTTPS), menos arquivos estáticos do Next.js
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
