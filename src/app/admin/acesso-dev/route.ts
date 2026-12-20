import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/demo/mode";
import { DEV_ACCOUNT_EMAIL, DEV_ACCOUNT_NAME, adminAccessMode, isPrivateHost } from "@/lib/security/admin-access";

export const dynamic = "force-dynamic";

/**
 * Acesso ao painel SEM digitar senha — somente em desenvolvimento local (ADMIN_DEV_ACCESS=1).
 * Não é uma autenticação falsa: o servidor abre uma sessão real do Supabase Auth para a conta
 * técnica de desenvolvimento (criada na primeira vez, sem senha) usando a chave secreta, que só
 * existe no servidor. Em qualquer outro ambiente esta rota responde 404.
 */
export async function GET(request: NextRequest) {
  const notFound = () => new NextResponse("Not found", { status: 404 });
  if (adminAccessMode() !== "dev-open") return notFound();
  if (!isPrivateHost(request.headers.get("host"))) return notFound();

  const nextParam = request.nextUrl.searchParams.get("next") ?? "";
  const next = /^\/admin(\/[\w\-/]*)?$/.test(nextParam) && !nextParam.startsWith("/admin/acesso-dev") ? nextParam : "/admin";
  const fail = (msg: string) => new NextResponse(
    `Acesso de desenvolvimento indisponível: ${msg}\n\nConfira NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local.`,
    { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } });

  try {
    const sb = await createClient(); // cliente com cookies: a sessão criada aqui vai para o navegador
    const admin = createAdminClient();

    if (isDemoMode()) {
      // Banco embutido: entra como o proprietário de demonstração
      const { data } = await admin.from("profiles").select("email").eq("role", "owner").eq("active", true).limit(1).maybeSingle();
      if (!data?.email) return fail("nenhum proprietário no banco de demonstração.");
      const r = await sb.auth.signInWithOtp({ email: data.email });
      if (r.error) return fail(r.error.message);
      return NextResponse.redirect(new URL(next, request.url));
    }

    // 1) Conta técnica (sem senha). "already registered" = já existe: segue normalmente.
    const created = await admin.auth.admin.createUser({
      email: DEV_ACCOUNT_EMAIL, email_confirm: true, user_metadata: { full_name: DEV_ACCOUNT_NAME, dev_account: true },
    });
    if (created.error && !/already|registered|exists/i.test(created.error.message)) return fail(created.error.message);

    // 2) Link de acesso gerado no servidor (nenhum e-mail é enviado)
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email: DEV_ACCOUNT_EMAIL });
    if (link.error || !link.data.user || !link.data.properties?.hashed_token) return fail(link.error?.message ?? "não foi possível gerar o acesso.");

    // 3) Perfil de proprietário da conta técnica (o código recusa esta conta fora do desenvolvimento)
    const prof = await admin.from("profiles").upsert(
      { id: link.data.user.id, full_name: DEV_ACCOUNT_NAME, email: DEV_ACCOUNT_EMAIL, role: "owner", active: true },
      { onConflict: "id" });
    if (prof.error) return fail(prof.error.message);

    // 4) Troca o link por uma sessão real (cookies httpOnly definidos pelo @supabase/ssr)
    const v = await sb.auth.verifyOtp({ type: "magiclink", token_hash: link.data.properties.hashed_token });
    if (v.error) return fail(v.error.message);
    return NextResponse.redirect(new URL(next, request.url));
  } catch (e) {
    return fail(e instanceof Error ? e.message : "erro desconhecido");
  }
}
