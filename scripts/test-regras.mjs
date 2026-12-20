// Testes das regras de negócio NO BANCO, sem instalar PostgreSQL: usa o PGlite (Postgres em WASM)
// com TODAS as migrations de supabase/migrations, o seed e um stub mínimo do Supabase (papéis e auth.uid()).
//
//   npm run test:regras
//
// Cada consulta roda como um papel do Supabase: anon (visitante), authenticated (equipe/cliente,
// com auth.uid() definido) ou service_role (o servidor do site, com a chave secreta).
// Os testes de CONCORRÊNCIA real (duas conexões ao mesmo tempo) ficam em supabase/tests/run_tests.sh,
// que exige um PostgreSQL 16; aqui a garantia final (restrição EXCLUDE) é testada diretamente.
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const ROOT = process.cwd();
const MIG = path.join(ROOT, "supabase", "migrations");
const STUB = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text unique);
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

const db = new PGlite({ extensions: { btree_gist, pgcrypto } });
await db.waitReady;
await db.exec(STUB);
const migrations = fs.readdirSync(MIG).filter((f) => f.endsWith(".sql")).sort();
// O bucket do Storage só existe no Supabase
for (const f of migrations.filter((f) => !f.includes("_storage"))) {
  try { await db.exec(fs.readFileSync(path.join(MIG, f), "utf8")); }
  catch (e) { console.error(`Falha ao aplicar ${f}: ${e.message}`); process.exit(1); }
}
await db.exec(fs.readFileSync(path.join(ROOT, "supabase", "seed.sql"), "utf8"));

let pass = 0, fail = 0;
const ok = (m) => { pass++; console.log(`  ✔ ${m}`); };
const bad = (m) => { fail++; console.log(`  ✘ ${m}`); };
const section = (t) => console.log(`\n${t}`);

/** Primeira coluna da primeira linha (texto) ou a mensagem de erro. */
async function as(who, sql, params = []) {
  await db.exec("begin");
  try {
    const role = who === "anon" || who === "service_role" ? who : who === "super" ? null : "authenticated";
    if (role) await db.query("select set_config('role', $1, true), set_config('request.jwt.claim.sub', $2, true)", [role, role === "authenticated" ? who : ""]);
    // Sem parâmetros pode haver vários comandos: vale o resultado do último
    const r = params.length ? await db.query(sql, params) : (await db.exec(sql)).at(-1) ?? { rows: [] };
    await db.exec("commit");
    const row = r.rows[0];
    if (!row) return "";
    const v = Object.values(row)[0];
    return v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  } catch (e) {
    await db.exec("rollback");
    return `ERRO: ${e.message}`;
  }
}
const q = (sql, p) => as("super", sql, p);
const eq = (m, got, want) => (got === want ? ok(m) : bad(`${m} (esperado '${want}', obtido '${got}')`));
const err = (m, got, frag) => (got.includes(frag) ? ok(m) : bad(`${m} (esperado erro '${frag}', obtido '${got}')`));
const truthy = (m, cond, detail = "") => (cond ? ok(m) : bad(`${m} ${detail}`));

// ---------------------------------------------------------------------------- preparação
const OWNER = "00000000-0000-0000-0000-000000000001";
const ADMIN = "00000000-0000-0000-0000-000000000002";
const LUCAS = "00000000-0000-0000-0000-000000000003";
const AMIL = "00000000-0000-0000-0000-000000000004";
const setup = await q(`
  insert into auth.users(id, email) values ('${OWNER}','o@x'),('${ADMIN}','a@x'),('${LUCAS}','l@x'),('${AMIL}','m@x');
  insert into profiles(id, full_name, role) values ('${OWNER}','Dono','owner'),('${ADMIN}','Admin','admin'),
    ('${LUCAS}','Lucas','barber'),('${AMIL}','Amilton','barber');
  insert into admin_permissions values ('${ADMIN}','appointments.manage');
  update barbers set profile_id='${LUCAS}' where name='Lucas';
  update barbers set profile_id='${AMIL}' where name='Amilton';
  insert into working_hours(barber_id, weekday, start_time, end_time)
    select b.id, d, '06:00'::time, '12:00'::time from barbers b, generate_series(0,6) d
    union all select b.id, d, '13:00'::time, '20:00'::time from barbers b, generate_series(0,6) d;
  update shop_settings set pix_key='chave-teste', pix_receiver_name='Recebedor', min_advance_minutes=0;
  select 'ok'`);
if (setup.startsWith("ERRO")) { console.error(setup); process.exit(1); }

const B_LUCAS = await q("select id from barbers where name='Lucas'");
const B_AMIL = await q("select id from barbers where name='Amilton'");
const B_GEO = await q("select id from barbers where name='Geovani'");
const S_CORTE = await q("select id from services where name='Corte'");
const day = async (n) => q(`select ((now() at time zone 'America/Sao_Paulo')::date + ${n})::text`);
const D2 = await day(2), D3 = await day(3), D4 = await day(4);
const at = (d, hm) => `${d} ${hm}-03`;

/** Pedido do site: como o servidor faz (service_role + request_appointment_server). */
const req = (barber, startsAt, name, phone, method = "cash", prev = null, coupon = null, user = null) =>
  as("service_role", `select request_appointment_server($1, $2, $3, $4, $5, $6, $7::payment_method, null, $8, $9)->>'token'`,
    [user, S_CORTE, barber, startsAt, name, phone, method, prev, coupon]);
const idOf = (tok) => q(`select id from appointments where public_token = $1`, [tok]);

// ---------------------------------------------------------------------------- testes
section("0. Vitrine pública (visitante)");
eq("lê serviços ativos", await as("anon", "select count(*) from services"), "9");
eq("lê profissionais ativos", await as("anon", "select count(*) from barbers"), "3");
truthy("lê vínculos profissional × serviço", Number(await as("anon", "select count(*) from barber_services")) > 0);
eq("lê configurações públicas", await as("anon", "select name from shop_settings"), "Barbearia dos Mano");
err("não lê expediente interno", await as("anon", "select count(*) from working_hours"), "permission denied");

section("1. Disponibilidade (duração, expediente com intervalo, fuso America/Sao_Paulo)");
const slots = (b, d, extra = "") => as("anon", `select count(*) from get_available_slots($1, $2::date, $3) ${extra}`, [S_CORTE, d, b]);
truthy("há horários livres", Number(await slots(B_LUCAS, D2)) > 0);
eq("corte de 40 min não cabe às 11:30 (intervalo das 12h)", await slots(B_LUCAS, D2, `where starts_at = '${at(D2, "11:30")}'`), "0");
eq("corte de 40 min cabe às 11:20", await slots(B_LUCAS, D2, `where starts_at = '${at(D2, "11:20")}'`), "1");
eq("primeiro horário é 06:00 no horário de Brasília",
  await as("anon", `select to_char(min(starts_at) at time zone 'America/Sao_Paulo','HH24:MI') from get_available_slots($1, $2::date, $3)`, [S_CORTE, D2, B_LUCAS]), "06:00");

section("2. Pedido do site começa PENDENTE e retém o horário");
const TOK1 = await req(B_LUCAS, at(D2, "10:00"), "Cliente Um", "(11) 99999-0001");
eq("status pendente com retenção", await q(`select status||'/'||holds_slot from appointments where public_token=$1`, [TOK1]), "pending/true");
eq("horário retido some da lista", await slots(B_LUCAS, D2, `where starts_at = '${at(D2, "10:00")}'`), "0");
eq("pagamento nasce separado e pendente", await q(`select a.status||'/'||p.status from appointments a join payments p on p.appointment_id=a.id where public_token=$1`, [TOK1]), "pending/pending");

section("3. Conflitos de horário");
err("segundo pedido no mesmo horário recusado", await req(B_LUCAS, at(D2, "10:00"), "Cliente Dois", "11999990002"), "SLOT_UNAVAILABLE");
err("sobreposição parcial recusada", await req(B_LUCAS, at(D2, "10:20"), "Cliente Dois", "11999990002"), "SLOT_UNAVAILABLE");
err("fora do expediente recusado", await req(B_LUCAS, at(D2, "12:10"), "Cliente Dois", "11999990002"), "SLOT_UNAVAILABLE");
const TB = await req(B_AMIL, at(D2, "10:00"), "Cliente B", "11999990003");
const IB = await idOf(TB);
err("garantia final do banco (EXCLUDE): mesmo forçando, não há sobreposição",
  await q(`update appointments set barber_id = $1 where id = $2`, [B_LUCAS, IB]), "appointments_no_overlap");

section("4. Acesso direto à API com a chave pública (migration 0900)");
err("visitante não cria pedido direto (pula limite e captcha)",
  await as("anon", `select request_appointment($1, $2, $3, 'X', '11999990009', 'cash')`, [S_CORTE, B_GEO, at(D2, "09:00")]), "permission denied");
err("visitante não chama a função do servidor",
  await as("anon", `select request_appointment_server(null, $1, $2, $3, 'X', '11999990009', 'cash')`, [S_CORTE, B_GEO, at(D2, "09:00")]), "permission denied");
err("visitante não testa cupons", await as("anon", `select preview_coupon('X', $1)`, [S_CORTE]), "permission denied");

section("5. 'Qualquer profissional' escolhe outro barbeiro livre");
const TA = await req(null, at(D2, "10:00"), "Cliente C", "11999990012");
const BA = await q(`select barber_id from appointments where public_token=$1`, [TA]);
truthy("alocado a um profissional livre", BA && BA !== B_LUCAS && BA !== B_AMIL, `(obtido ${BA})`);

section("6. Permissões");
const ID1 = await idOf(TOK1);
err("barbeiro não aprova", await as(LUCAS, `select approve_appointment($1)`, [ID1]), "FORBIDDEN");
eq("barbeiro não vê agenda de outro", await as(AMIL, `select count(*) from appointments where barber_id=$1`, [B_LUCAS]), "0");
truthy("barbeiro vê a própria agenda", Number(await as(LUCAS, `select count(*) from appointments where barber_id=$1`, [B_LUCAS])) >= 1);
err("visitante não lê agendamentos", await as("anon", "select count(*) from appointments"), "permission denied");
err("visitante não lê clientes", await as("anon", "select count(*) from customers"), "permission denied");
eq("token aleatório não revela nada", await as("anon", "select get_booking_by_token(gen_random_uuid())"), "");
err("visitante não aprova", await as("anon", `select approve_appointment($1)`, [ID1]), "permission denied");
eq("barbeiro não vê financeiro geral", await as(LUCAS, "select dashboard_stats(current_date, current_date)->'revenue'"), "");
eq("admin sem permissão não lê auditoria", await as(ADMIN, "select count(*) from audit_log"), "0");
eq("barbeiro não altera configurações", await as(LUCAS, "update shop_settings set name='x' returning name"), "");

section("7. Aprovação transacional");
eq("admin aprova", await as(ADMIN, `select approve_appointment($1)->>'status'`, [ID1]), "confirmed");
eq("registra quem e quando aprovou", await q(`select (approved_by=$2)::text||'/'||(approved_at is not null)::text from appointments where id=$1`, [ID1, ADMIN]), "true/true");
eq("notificação de aprovação enfileirada", await q(`select count(*) from notifications where appointment_id=$1 and type='approved'`, [ID1]), "1");
err("não aprova duas vezes", await as(ADMIN, `select approve_appointment($1)`, [ID1]), "INVALID_STATE");
eq("aprovar não confirma o pagamento", await q(`select status from payments where appointment_id=$1`, [ID1]), "pending");

section("8. Sem retenção: revalida disponibilidade ao aprovar");
await q("update shop_settings set pending_hold_minutes = 0");
const TX = await req(B_LUCAS, at(D2, "16:00"), "Cliente X", "11999990020");
const TY = await req(B_LUCAS, at(D2, "16:00"), "Cliente Y", "11999990021");
const IX = await idOf(TX), IY = await idOf(TY);
truthy("dois pedidos pendentes aceitos sem retenção", IX && IY && !IX.startsWith("ERRO") && !IY.startsWith("ERRO"), `${TX} / ${TY}`);
eq("primeira aprovação confirma", await as(OWNER, `select approve_appointment($1)->>'status'`, [IX]), "confirmed");
err("segunda aprovação no mesmo horário é barrada", await as(ADMIN, `select approve_appointment($1)`, [IY]), "SLOT_UNAVAILABLE");
eq("aprova trocando para um profissional livre", await as(ADMIN, `select approve_appointment($1, $2)->>'status'`, [IY, B_AMIL]), "confirmed");

section("9. Recusa, sugestão e novo pedido");
const TR = await req(B_AMIL, at(D2, "17:00"), "Cliente R", "11999990030");
const IR = await idOf(TR);
eq("sugestão registrada", await as(ADMIN, `select suggest_time($1, $2, null, 'Pode ser às 18h?')->>'status'`, [IR, at(D2, "18:00")]), "pending");
eq("cliente aceita e continua pendente", await as("anon", `select accept_suggestion($1)->>'status'`, [TR]), "pending");
eq("horário movido para 18:00", await q(`select to_char(starts_at at time zone 'America/Sao_Paulo','HH24:MI') from appointments where id=$1`, [IR]), "18:00");
eq("recusa", await as(ADMIN, `select reject_appointment($1, 'Agenda cheia')->>'status'`, [IR]), "rejected");
eq("motivo registrado", await q(`select rejection_reason from appointments where id=$1`, [IR]), "Agenda cheia");
const TR2 = await req(B_AMIL, at(D2, "18:00"), "Cliente R", "11999990030", "cash", TR);
eq("novo pedido após recusa fica ligado ao anterior", await q(`select (previous_appointment_id=$2)::text from appointments where public_token=$1`, [TR2, IR]), "true");

section("10. Cancelamento e reagendamento");
eq("reagenda confirmado", await as(ADMIN, `select reschedule_appointment($1, $2)->>'status'`, [ID1, at(D2, "15:00")]), "confirmed");
eq("horário antigo liberado", await slots(B_LUCAS, D2, `where starts_at = '${at(D2, "10:00")}'`), "1");
err("não reagenda para horário ocupado", await as(ADMIN, `select reschedule_appointment($1, $2)`, [ID1, at(D2, "16:00")]), "SLOT_UNAVAILABLE");
eq("cliente cancela pelo link", await as("anon", `select cancel_booking_by_token($1)->>'status'`, [TOK1]), "cancelled");
eq("horário cancelado volta a ficar livre", await slots(B_LUCAS, D2, `where starts_at = '${at(D2, "15:00")}'`), "1");
eq("histórico preservado (registro cancelado continua no banco)", await q(`select count(*) from appointments where id=$1`, [ID1]), "1");

section("11. Expiração");
await q("update shop_settings set pending_hold_minutes = 30, pending_expire_hours = 12");
const TE = await req(B_LUCAS, at(D2, "08:00"), "Cliente E", "11999990040");
await q(`update appointments set hold_expires_at = now() - interval '1 minute' where public_token=$1`, [TE]);
await as("service_role", "select release_expired_holds()");
eq("retenção vencida libera horário, pedido segue pendente", await q(`select status||'/'||holds_slot from appointments where public_token=$1`, [TE]), "pending/false");
await q(`update appointments set created_at = now() - interval '13 hours' where public_token=$1`, [TE]);
await as("service_role", "select release_expired_holds()");
eq("pedido expirado e pagamento cancelado", await q(`select a.status||'/'||p.status from appointments a join payments p on p.appointment_id=a.id where public_token=$1`, [TE]), "expired/cancelled");
err("não aprova pedido expirado", await as(ADMIN, `select approve_appointment($1)`, [await idOf(TE)]), "INVALID_STATE");
err("visitante não dispara a rotina de expiração", await as("anon", "select release_expired_holds()"), "permission denied");

section("12. Folgas, férias e feriados");
await q(`insert into schedule_blocks(barber_id, kind, starts_at, ends_at) values ($1,'vacation',$2,$3)`, [B_AMIL, at(D3, "00:00"), at(D3, "23:59")]);
eq("férias removem todos os horários do profissional", await slots(B_AMIL, D3), "0");
truthy("outro profissional segue disponível", Number(await slots(B_LUCAS, D3)) > 0);
await q(`insert into schedule_blocks(barber_id, kind, starts_at, ends_at) values (null,'holiday',$1,$2)`, [at(D3, "00:00"), at(D3, "23:59")]);
eq("feriado bloqueia a barbearia toda", await slots(null, D3), "0");
err("pedido em dia de feriado recusado", await req(B_LUCAS, at(D3, "10:00"), "Cliente F", "11999990045"), "SLOT_UNAVAILABLE");

section("13. Pagamento separado do agendamento; receita só com pagamento confirmado");
const PAY = await q(`select id from payments where appointment_id=$1`, [IY]);
eq("receita zero com pagamentos pendentes", await as(OWNER, "select dashboard_stats(current_date - 30, current_date + 30)->'revenue'->>'period_cents'"), "0");
err("admin sem finance.manage não confirma pagamento", await as(ADMIN, `select set_payment_status($1,'confirmed')`, [PAY]), "FORBIDDEN");
eq("proprietário confirma pagamento", await as(OWNER, `select set_payment_status($1,'confirmed','pix_in_person')->>'status'`, [PAY]), "confirmed");
eq("receita passa a contar", await as(OWNER, "select dashboard_stats(current_date - 30, current_date + 30)->'revenue'->>'period_cents'"), "4500");
const TP = await req(B_LUCAS, at(D4, "07:00"), "Cliente P", "11999990050", "pix");
const IP = await q(`select p.id from payments p join appointments a on a.id=p.appointment_id where a.public_token=$1`, [TP]);
err("não confirma pagamento de pedido não aprovado", await as(OWNER, `select set_payment_status($1,'confirmed')`, [IP]), "INVALID_STATE");

section("14. Preço histórico e preservação de cadastros");
await as(OWNER, `update services set price_cents = 9900 where id = $1`, [S_CORTE]);
eq("mudar o preço não altera pedidos já feitos", await q(`select price_cents from appointments where public_token=$1`, [TP]), "4500");
eq("novo pedido usa o preço novo", await q(`select price_cents from appointments where public_token=$1`, [await req(B_GEO, at(D4, "07:00"), "Cliente N", "11999990055")]), "9900");
err("profissional com histórico não pode ser apagado", await as(OWNER, `delete from barbers where id=$1`, [B_LUCAS]), "foreign key constraint");
err("serviço com histórico não pode ser apagado", await as(OWNER, `delete from services where id=$1`, [S_CORTE]), "foreign key constraint");
await as(OWNER, `update services set price_cents = 4500 where id = $1`, [S_CORTE]);

section("15. Auditoria");
truthy("ações administrativas registradas", Number(await q(`select count(*) from audit_log where entity='appointments' and actor_id=$1`, [ADMIN])) > 0);

section("16. Proteções administrativas e conteúdo do site (CMS)");
err("barbeiro não se desativa", await as(LUCAS, `update barbers set active=false where id=$1 returning id`, [B_LUCAS]), "FORBIDDEN");
eq("barbeiro edita a própria bio", await as(LUCAS, `update barbers set bio='Especialista em degradê' where id=$1 returning bio`, [B_LUCAS]), "Especialista em degradê");
eq("barbeiro não edita outro perfil", await as(LUCAS, `update barbers set bio='x' where id=$1 returning id`, [B_AMIL]), "");
err("admin sem schedule.manage não altera horários", await as(ADMIN, `select set_working_hours($1, '[]'::jsonb)`, [B_LUCAS]), "FORBIDDEN");
await q(`insert into admin_permissions values ($1,'content.manage')`, [ADMIN]);
eq("content.manage edita título do site", await as(ADMIN, "update shop_settings set headline='Novo título' returning headline"), "Novo título");
eq("content.manage edita botões, seções e chamada final",
  await as(ADMIN, `update shop_settings set hero_cta_label='Agendar', hero_cta_href='/agendar', cta_title='Bora?', home_sections='{"numeros":false}' returning home_sections->>'numeros'`), "false");
err("content.manage não altera a chave PIX", await as(ADMIN, "update shop_settings set pix_key='golpe' returning pix_key"), "FORBIDDEN");
err("content.manage não altera redes sociais e links", await as(ADMIN, `update shop_settings set facebook_url='https://evil.example' returning 1`), "FORBIDDEN");
err("seções devem ser um objeto JSON", await as(OWNER, `update shop_settings set home_sections='[]' returning 1`), "home_sections");
err("links externos devem ser uma lista JSON", await as(OWNER, `update shop_settings set external_links='{}' returning 1`), "external_links");
eq("galeria aceita descrição", await as(OWNER, `insert into gallery_images(image_path, caption, description) values ('gallery/x.webp','Título','Descrição') returning description`), "Descrição");
eq("visitante vê a foto publicada", await as("anon", "select count(*) from gallery_images where caption = 'Título'"), "1");
await q("update gallery_images set published = false where caption = 'Título'");
eq("visitante não vê foto em rascunho", await as("anon", "select count(*) from gallery_images where caption = 'Título'"), "0");
eq("proprietário redefine expediente", (await as(OWNER, `select set_working_hours($1, '[{"weekday":1,"start":"09:00","end":"12:00"},{"weekday":1,"start":"13:00","end":"18:00"}]'::jsonb)`, [B_AMIL]), await q(`select count(*) from working_hours where barber_id=$1`, [B_AMIL])), "2");
await as(OWNER, `select set_working_hours($1, '[{"weekday":1,"start":"09:00","end":"12:00"},{"weekday":1,"start":"11:00","end":"13:00"}]'::jsonb)`, [B_AMIL]);
eq("faixas sobrepostas rejeitadas sem perder as atuais", await q(`select count(*) from working_hours where barber_id=$1`, [B_AMIL]), "2");
eq("barbeiro só vê os próprios clientes", await as(LUCAS, "select count(*) from customer_overview"), await q(`select count(distinct customer_id)::text from appointments where barber_id=$1`, [B_LUCAS]));
err("admin não altera as próprias permissões", await as(ADMIN, `select set_admin_permissions($1, array['finance.view'])`, [ADMIN]), "FORBIDDEN");

section("17. Cadastro futuro do proprietário (owner_enrollment)");
err("visitante não lê autorizações de CPF", await as("anon", "select count(*) from owner_enrollment"), "permission denied");
err("equipe não lê autorizações de CPF", await as(OWNER, "select count(*) from owner_enrollment"), "permission denied");
err("equipe não insere autorização de CPF", await as(OWNER, "insert into owner_enrollment(cpf_hmac) values ('x') returning 1"), "permission denied");
err("o mesmo CPF não serve para dois perfis", await q(`update profiles set cpf_hmac='h1' where id in ($1, $2)`, [OWNER, ADMIN]), "profiles_cpf_hmac_key");

section("18. Cupons");
err("admin sem coupons.manage não cria cupom", await as(ADMIN, "insert into coupons(code, discount_type, discount_value) values ('HACK','percent',50) returning id"), "row-level security");
eq("proprietário cria cupom", await as(OWNER, "insert into coupons(code, discount_type, discount_value, max_redemptions) values ('DEZ10','percent',10,1) returning code"), "DEZ10");
await q(`insert into coupons(code, discount_type, discount_value, valid_until) values ('VENCIDO','fixed',500, now() - interval '1 day');
  insert into coupons(code, discount_type, discount_value, service_ids) values ('SOBARBA','fixed',500, array[(select id from services where name='Pezinho')]);
  insert into coupons(code, discount_type, discount_value) values ('MENOS5','fixed',500);`);
err("visitante não lista cupons", await as("anon", "select count(*) from coupons"), "permission denied");
eq("prévia: 10% sobre R$ 45 = R$ 40,50", await as("service_role", `select preview_coupon('dez10', $1)->>'final_cents'`, [S_CORTE]), "4050");
eq("prévia não expõe o id do cupom", await as("service_role", `select (preview_coupon('dez10', $1) ? 'coupon_id')::text`, [S_CORTE]), "false");
err("código inválido", await as("service_role", `select preview_coupon('NAOEXISTE', $1)`, [S_CORTE]), "COUPON_INVALID");
err("cupom vencido", await as("service_role", `select preview_coupon('VENCIDO', $1)`, [S_CORTE]), "COUPON_EXPIRED");
err("cupom de outro serviço", await as("service_role", `select preview_coupon('SOBARBA', $1)`, [S_CORTE]), "COUPON_NOT_APPLICABLE");
const TOKC = await req(B_LUCAS, at(D4, "08:00"), "Cliente Cupom", "11999990060", "cash", null, "dez10");
eq("pedido com cupom grava preço final e desconto", await q(`select price_cents||'/'||original_price_cents||'/'||discount_cents||'/'||status from appointments where public_token=$1`, [TOKC]), "4050/4500/450/pending");
eq("pagamento usa o valor com desconto", await q(`select p.amount_cents from payments p join appointments a on a.id=p.appointment_id where a.public_token=$1`, [TOKC]), "4050");
err("limite de usos respeitado", await req(B_LUCAS, at(D4, "09:00"), "Outro", "11999990061", "cash", null, "DEZ10"), "COUPON_LIMIT");
await as(OWNER, `select reject_appointment($1, 'teste')`, [await idOf(TOKC)]);
eq("uso liberado após recusa", await q(`select status from appointments where public_token=$1`, [await req(B_LUCAS, at(D4, "09:00"), "Outro", "11999990061", "cash", null, "DEZ10")]), "pending");
await req(B_LUCAS, at(D4, "10:00"), "Terceiro", "11999990062", "cash", null, "NAOEXISTE");
eq("cupom inválido não grava agendamento", await q(`select count(*) from appointments where starts_at=$1`, [at(D4, "10:00")]), "0");

section("19. Cliente logado vê somente os próprios dados");
const C1 = "00000000-0000-0000-0000-0000000000c1", C2 = "00000000-0000-0000-0000-0000000000c2";
await q(`insert into auth.users(id, email) values ('${C1}','c1@x'),('${C2}','c2@x')`);
const TOKU = await req(B_GEO, at(D4, "11:00"), "Cliente Logado", "11999990070", "cash", null, null, C1);
eq("pedido logado vincula o usuário", await q(`select customer_user_id from appointments where public_token=$1`, [TOKU]), C1);
eq("cliente vê o próprio agendamento", await as(C1, "select jsonb_array_length(my_appointments())"), "1");
eq("sem observações internas", await as(C1, "select (my_appointments()->0 ? 'internal_notes')::text"), "false");
eq("outro cliente não vê", await as(C2, "select jsonb_array_length(my_appointments())"), "0");
eq("cliente não lê a tabela de agendamentos", await as(C1, "select count(*) from appointments"), "0");
eq("cliente não lê a tabela de clientes", await as(C1, "select count(*) from customers"), "0");
eq("cliente não lê pagamentos", await as(C1, "select count(*) from payments"), "0");
err("cliente não aprova", await as(C1, `select approve_appointment($1)`, [await idOf(TOKU)]), "FORBIDDEN");

console.log(`\nResultado: ${pass} ok, ${fail} falha(s)`);
await db.close();
process.exit(fail ? 1 : 0);
