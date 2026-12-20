import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { DEMO_DATA_SQL } from "./demo-data";

export type DemoRole = "anon" | "authenticated" | "service_role";

const ROOT = process.cwd();
export const DEMO_DIR = path.join(ROOT, ".demo-data");
const MIGRATIONS = [
  "20261213000100_schema", "20261213000200_functions", "20261213000300_rls",
  "20261213000500_admin_helpers", "20261213000600_coupons_customer_access", "20261213000700_function_search_path",
  "20261219000800_security_hardening", "20261219000900_lock_public_booking_rpc", "20261220001000_cms_site",
  "20261221001100_performance_indexes",
];

// Ambiente mínimo do Supabase: papéis, auth.users (com senha) e auth.uid()
const STUB_SQL = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  encrypted_password text,
  created_at timestamptz not null default now()
);
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

type State = { db: PGlite; ready: Promise<void>; queue: Promise<unknown> };
const g = globalThis as unknown as { __bdmDemo?: State };

async function open(): Promise<PGlite> {
  fs.mkdirSync(DEMO_DIR, { recursive: true });
  try {
    const db = new PGlite(path.join(DEMO_DIR, "pgdata"), { extensions: { btree_gist, pgcrypto } });
    await db.waitReady;
    return db;
  } catch (e) {
    console.warn("[demo] não foi possível gravar em disco; usando banco em memória.", e);
    const db = new PGlite({ extensions: { btree_gist, pgcrypto } });
    await db.waitReady;
    return db;
  }
}

async function init(db: PGlite) {
  const exists = await db.query<{ ok: boolean }>("select to_regclass('public.shop_settings') is not null as ok");
  if (exists.rows[0]?.ok) return upgrade(db);
  console.log("[demo] criando o banco de demonstração…");
  await db.exec("begin");
  try {
    await db.exec(STUB_SQL);
    for (const m of MIGRATIONS) {
      await db.exec(fs.readFileSync(path.join(ROOT, "supabase", "migrations", `${m}.sql`), "utf8"));
    }
    await db.exec(fs.readFileSync(path.join(ROOT, "supabase", "seed.sql"), "utf8"));
    await db.exec(DEMO_DATA_SQL);
    await db.exec(APPLIED_SQL);
    await db.query(`insert into auth._demo_migrations(name) select unnest($1::text[]) on conflict do nothing`, [MIGRATIONS]);
    await db.exec("commit");
  } catch (e) {
    await db.exec("rollback");
    console.error("[demo] falha ao criar o banco:", e);
    throw e;
  }
  console.log("[demo] banco pronto.");
}

// Controle das migrations aplicadas no banco de demonstração (fora do schema public)
const APPLIED_SQL = `create table if not exists auth._demo_migrations (name text primary key);`;
const FIRST_RELEASE = MIGRATIONS.slice(0, 6); // bancos criados antes do controle já tinham estas

/** Banco de demonstração já existente: aplica só as migrations novas. */
async function upgrade(db: PGlite) {
  await db.exec(APPLIED_SQL);
  const r = await db.query<{ name: string }>("select name from auth._demo_migrations");
  const done = new Set(r.rows.length ? r.rows.map((x) => x.name) : FIRST_RELEASE);
  const pending = MIGRATIONS.filter((m) => !done.has(m));
  if (!pending.length) return;
  console.log(`[demo] atualizando o banco de demonstração (${pending.length} migration(s))…`);
  await db.exec("begin");
  try {
    for (const m of pending) {
      await db.exec(fs.readFileSync(path.join(ROOT, "supabase", "migrations", `${m}.sql`), "utf8"));
    }
    await db.query(`insert into auth._demo_migrations(name) select unnest($1::text[]) on conflict do nothing`, [[...done, ...pending]]);
    await db.exec("commit");
  } catch (e) {
    await db.exec("rollback");
    console.error("[demo] falha ao atualizar o banco:", e);
    throw e;
  }
}

function state(): State {
  if (!g.__bdmDemo) {
    const s = { queue: Promise.resolve() } as State;
    s.ready = open().then(async (db) => { s.db = db; await init(db); });
    // Em caso de falha, a próxima requisição tenta de novo
    s.ready.catch(() => { if (g.__bdmDemo === s) { g.__bdmDemo = undefined; s.db?.close().catch(() => {}); } });
    g.__bdmDemo = s;
  }
  return g.__bdmDemo;
}

/**
 * Executa uma operação como um papel do Supabase (anon/authenticated/service_role),
 * com auth.uid() = uid, dentro de uma transação. As operações são serializadas.
 */
export async function runAs<T>(role: DemoRole, uid: string | null, fn: (db: PGlite) => Promise<T>): Promise<T> {
  const s = state();
  await s.ready;
  const job = s.queue.then(async () => {
    await s.db.exec("begin");
    try {
      await s.db.query(`select set_config('role', $1, true), set_config('request.jwt.claim.sub', $2, true)`, [role, uid ?? ""]);
      const out = await fn(s.db);
      await s.db.exec("commit");
      return out;
    } catch (e) {
      await s.db.exec("rollback").catch(() => {});
      throw e;
    }
  });
  s.queue = job.catch(() => {});
  return job;
}

/** Operação privilegiada (sem RLS), usada por login e cadastro de usuários. */
export function runAsSystem<T>(fn: (db: PGlite) => Promise<T>): Promise<T> {
  const s = state();
  return s.ready.then(() => {
    const job = s.queue.then(() => fn(s.db));
    s.queue = job.catch(() => {});
    return job;
  });
}

/** Segredo local para assinar o cookie de sessão da demonstração. */
export function demoSecret(): string {
  fs.mkdirSync(DEMO_DIR, { recursive: true });
  const f = path.join(DEMO_DIR, "secret");
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString("hex"));
  return fs.readFileSync(f, "utf8").trim();
}
