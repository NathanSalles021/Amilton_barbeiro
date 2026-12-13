import "server-only";
import type { PGlite } from "@electric-sql/pglite";
import { runAs, type DemoRole } from "./db";

/**
 * Tradutor mínimo da API de consulta do supabase-js (PostgREST) para SQL,
 * executado no PGlite com o papel e o usuário da sessão (as políticas RLS valem).
 * Cobre o subconjunto usado pelo app: select com relações, filtros, ordenação,
 * paginação, contagem, insert/update/delete e rpc.
 */

export type PgError = { message: string; code?: string; details?: string; hint?: string };
export type Result<T = unknown> = { data: T; error: PgError | null; count?: number | null; status?: number };

const IDENT = /^[a-z_][a-z0-9_]*$/;
function ident(s: string): string {
  if (!IDENT.test(s)) throw { message: `Identificador inválido: ${s}` };
  return `"${s}"`;
}

export function toPgError(e: unknown): PgError {
  const x = e as { message?: string; code?: string; detail?: string; details?: string; hint?: string };
  return { message: x?.message ?? String(e), code: x?.code, details: x?.detail ?? x?.details, hint: x?.hint };
}

// ---------------------------------------------------------------------------
// Metadados: chaves estrangeiras (para as relações do select) e funções
// ---------------------------------------------------------------------------
type Fk = { name: string; src: string; srcCols: string[]; tgt: string; tgtCols: string[]; srcUnique: boolean };
let fkCache: Fk[] | null = null;
const viewBase: Record<string, string> = { customer_overview: "customers" };

async function fks(db: PGlite): Promise<Fk[]> {
  if (fkCache) return fkCache;
  const r = await db.query<{ name: string; src: string; src_cols: string[]; tgt: string; tgt_cols: string[]; src_unique: boolean }>(`
    select c.conname as name, s.relname as src, t.relname as tgt,
      array(select a.attname::text from unnest(c.conkey) k join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k) as src_cols,
      array(select a.attname::text from unnest(c.confkey) k join pg_attribute a on a.attrelid = c.confrelid and a.attnum = k) as tgt_cols,
      exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indisunique and i.indkey::int2[] @> c.conkey and array_length(i.indkey::int2[],1) = array_length(c.conkey,1)) as src_unique
    from pg_constraint c
    join pg_class s on s.oid = c.conrelid join pg_namespace ns on ns.oid = s.relnamespace
    join pg_class t on t.oid = c.confrelid join pg_namespace nt on nt.oid = t.relnamespace
    where c.contype = 'f' and ns.nspname = 'public' and nt.nspname = 'public'`);
  fkCache = r.rows.map((x) => ({ name: x.name, src: x.src, srcCols: x.src_cols, tgt: x.tgt, tgtCols: x.tgt_cols, srcUnique: x.src_unique }));
  return fkCache;
}

const fnCache = new Map<string, { setof: boolean; void: boolean }>();
async function fnInfo(db: PGlite, name: string) {
  const c = fnCache.get(name);
  if (c) return c;
  const r = await db.query<{ setof: boolean; isvoid: boolean }>(
    `select p.proretset as setof, p.prorettype = 'void'::regtype as isvoid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = $1 limit 1`, [name]);
  if (!r.rows[0]) throw { message: `Could not find the function public.${name}`, code: "PGRST202" };
  const info = { setof: r.rows[0].setof, void: r.rows[0].isvoid };
  fnCache.set(name, info);
  return info;
}

// ---------------------------------------------------------------------------
// Parser do select: "a, b, alias:tabela!fk!inner(c, d, sub(e))"
// ---------------------------------------------------------------------------
type Node =
  | { kind: "star" }
  | { kind: "col"; name: string; alias: string }
  | { kind: "embed"; alias: string; table: string; hint?: string; inner: boolean; children: Node[] };

function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

function parseSelect(s: string): Node[] {
  return splitTop(s.replace(/\s+/g, " ")).map((part): Node => {
    if (part === "*") return { kind: "star" };
    const paren = part.indexOf("(");
    if (paren >= 0) {
      const head = part.slice(0, paren).trim();
      const body = part.slice(paren + 1, part.lastIndexOf(")"));
      let alias: string | undefined, rest = head;
      if (head.includes(":")) [alias, rest] = head.split(":").map((x) => x.trim());
      const bits = rest.split("!").map((x) => x.trim());
      const table = bits[0];
      const inner = bits.includes("inner");
      const hint = bits.slice(1).find((b) => b !== "inner" && b !== "left");
      return { kind: "embed", alias: alias ?? table, table, hint, inner, children: parseSelect(body) };
    }
    if (part.includes(":")) {
      const [alias, name] = part.split(":").map((x) => x.trim());
      return { kind: "col", alias, name };
    }
    return { kind: "col", name: part, alias: part };
  });
}

// ---------------------------------------------------------------------------
// Construção do SQL
// ---------------------------------------------------------------------------
type Filter = { path: string[]; col: string; sql: (ref: string, p: (v: unknown) => string) => string };

class Sql {
  params: unknown[] = [];
  n = 0;
  p = (v: unknown) => { this.params.push(v); return `$${this.params.length}`; };
  alias() { return `t${++this.n}`; }
}

async function relation(db: PGlite, parent: string, target: string, hint?: string) {
  const list = await fks(db);
  const p = viewBase[parent] ?? parent;
  const t = viewBase[target] ?? target;
  const cands: { fk: Fk; dir: "toOne" | "toMany" }[] = [];
  for (const fk of list) {
    if (hint && fk.name !== hint && !fk.srcCols.includes(hint)) continue;
    if (fk.src === p && fk.tgt === t) cands.push({ fk, dir: "toOne" });
    else if (fk.src === t && fk.tgt === p) cands.push({ fk, dir: fk.srcUnique ? "toOne" : "toMany" });
  }
  if (cands.length === 0) throw { message: `Could not find a relationship between '${parent}' and '${target}'`, code: "PGRST200" };
  if (cands.length > 1) throw { message: `More than one relationship was found for '${parent}' and '${target}'`, code: "PGRST201" };
  const { fk, dir } = cands[0];
  const forward = fk.src === p && fk.tgt === t;
  // condição de junção entre o alias pai (pa) e o filho (ca)
  const join = (pa: string, ca: string) => fk.srcCols.map((c, i) =>
    forward ? `${ca}.${ident(fk.tgtCols[i])} = ${pa}.${ident(c)}` : `${ca}.${ident(c)} = ${pa}.${ident(fk.tgtCols[i])}`).join(" and ");
  return { dir, join };
}

async function objectExpr(db: PGlite, q: Sql, table: string, alias: string, nodes: Node[], filters: Filter[], path: string[]): Promise<string> {
  const pairs: string[] = [];
  let star = false;
  for (const n of nodes) {
    if (n.kind === "star") star = true;
    else if (n.kind === "col") pairs.push(`'${n.alias}', ${alias}.${ident(n.name)}`);
    else pairs.push(`'${n.alias}', ${await embedExpr(db, q, table, alias, n, filters, [...path, n.alias])}`);
  }
  const obj = pairs.length ? `jsonb_build_object(${pairs.join(", ")})` : `'{}'::jsonb`;
  return star ? `(to_jsonb(${alias}.*) || ${obj})` : obj;
}

async function embedExpr(db: PGlite, q: Sql, parent: string, pa: string, n: Extract<Node, { kind: "embed" }>, filters: Filter[], path: string[]) {
  const rel = await relation(db, parent, n.table, n.hint);
  const ca = q.alias();
  const own = filters.filter((f) => f.path.join(".") === path.join("."));
  const where = [rel.join(pa, ca), ...own.map((f) => f.sql(`${ca}.${ident(f.col)}`, q.p))].join(" and ");
  const obj = await objectExpr(db, q, n.table, ca, n.children, filters, path);
  return rel.dir === "toOne"
    ? `(select ${obj} from public.${ident(n.table)} ${ca} where ${where} limit 1)`
    : `coalesce((select jsonb_agg(${obj}) from public.${ident(n.table)} ${ca} where ${where}), '[]'::jsonb)`;
}

async function innerConds(db: PGlite, q: Sql, parent: string, pa: string, nodes: Node[], filters: Filter[], path: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const n of nodes) {
    if (n.kind !== "embed") continue;
    const sub = [...path, n.alias];
    const hasFilter = filters.some((f) => f.path.join(".") === sub.join("."));
    if (!n.inner && !hasFilter) continue;
    if (!n.inner) continue; // filtros em relação sem !inner só filtram o conteúdo embutido
    const rel = await relation(db, parent, n.table, n.hint);
    const ca = q.alias();
    const own = filters.filter((f) => f.path.join(".") === sub.join("."));
    const conds = [rel.join(pa, ca), ...own.map((f) => f.sql(`${ca}.${ident(f.col)}`, q.p)),
      ...(await innerConds(db, q, n.table, ca, n.children, filters, sub))];
    out.push(`exists (select 1 from public.${ident(n.table)} ${ca} where ${conds.join(" and ")})`);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Builder encadeável (thenable), no formato do supabase-js
// ---------------------------------------------------------------------------
type Op = "select" | "insert" | "update" | "delete";

export class DemoQuery<T = unknown> implements PromiseLike<Result<T>> {
  private op: Op = "select";
  private columns = "*";
  private returning: string | null = null;
  private values: Record<string, unknown>[] = [];
  private patch: Record<string, unknown> = {};
  private filters: Filter[] = [];
  private orders: { col: string; asc: boolean; nullsFirst?: boolean }[] = [];
  private lim: number | null = null;
  private off: number | null = null;
  private countMode: "exact" | null = null;
  private headOnly = false;
  private mode: "many" | "single" | "maybe" = "many";

  constructor(private table: string, private role: DemoRole, private uid: string | null) {}

  select(cols = "*", opts?: { count?: "exact" | "planned" | "estimated"; head?: boolean }) {
    if (this.op === "select") this.columns = cols;
    else this.returning = cols;
    if (opts?.count) this.countMode = "exact";
    if (opts?.head) this.headOnly = true;
    return this;
  }
  insert(v: Record<string, unknown> | Record<string, unknown>[]) { this.op = "insert"; this.values = Array.isArray(v) ? v : [v]; return this; }
  update(v: Record<string, unknown>) { this.op = "update"; this.patch = v; return this; }
  delete() { this.op = "delete"; return this; }

  private add(col: string, sql: Filter["sql"]) {
    const parts = col.split(".");
    this.filters.push({ path: parts.slice(0, -1), col: parts[parts.length - 1], sql });
    return this;
  }
  eq(c: string, v: unknown) { return v === null ? this.add(c, (r) => `${r} is null`) : this.add(c, (r, p) => `${r} = ${p(v)}`); }
  neq(c: string, v: unknown) { return this.add(c, (r, p) => `${r} is distinct from ${p(v)}`); }
  gt(c: string, v: unknown) { return this.add(c, (r, p) => `${r} > ${p(v)}`); }
  gte(c: string, v: unknown) { return this.add(c, (r, p) => `${r} >= ${p(v)}`); }
  lt(c: string, v: unknown) { return this.add(c, (r, p) => `${r} < ${p(v)}`); }
  lte(c: string, v: unknown) { return this.add(c, (r, p) => `${r} <= ${p(v)}`); }
  like(c: string, v: string) { return this.add(c, (r, p) => `${r}::text like ${p(v)}`); }
  ilike(c: string, v: string) { return this.add(c, (r, p) => `${r}::text ilike ${p(v)}`); }
  is(c: string, v: null | boolean) { return this.add(c, (r) => `${r} is ${v === null ? "null" : v ? "true" : "false"}`); }
  in(c: string, vs: readonly unknown[]) {
    return this.add(c, (r, p) => (vs.length ? `${r} in (${vs.map((v) => p(v)).join(", ")})` : "false"));
  }
  contains(c: string, vs: unknown[]) { return this.add(c, (r, p) => `${r} @> ${p(enc(vs))}`); }
  match(o: Record<string, unknown>) { for (const [k, v] of Object.entries(o)) this.eq(k, v); return this; }
  not(c: string, op: string, v: unknown) {
    if (op === "is") return this.add(c, (r) => `${r} is not ${v === null || v === "null" ? "null" : v ? "true" : "false"}`);
    if (op === "in") {
      const list = Array.isArray(v) ? v : String(v).replace(/^\(|\)$/g, "").split(",").map((x) => x.trim()).filter(Boolean);
      return this.add(c, (r, p) => (list.length ? `${r} not in (${list.map((x) => p(x)).join(", ")})` : "true"));
    }
    if (op === "eq") return this.add(c, (r, p) => `${r} is distinct from ${p(v)}`);
    throw new Error(`Filtro not.${op} não suportado no modo demonstração`);
  }
  order(col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending ?? true, nullsFirst: opts?.nullsFirst });
    return this;
  }
  limit(n: number) { this.lim = n; return this; }
  range(from: number, to: number) { this.off = from; this.lim = to - from + 1; return this; }
  single() { this.mode = "single"; return this as unknown as DemoQuery<T>; }
  maybeSingle() { this.mode = "maybe"; return this as unknown as DemoQuery<T>; }
  returns<U>() { return this as unknown as DemoQuery<U>; }

  then<A = Result<T>, B = never>(ok?: ((v: Result<T>) => A | PromiseLike<A>) | null, err?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.execute().then(ok, err);
  }

  private async execute(): Promise<Result<T>> {
    try {
      const out = await runAs(this.role, this.uid, (db) => this.run(db));
      return out as Result<T>;
    } catch (e) {
      return { data: null as T, error: toPgError(e), count: null };
    }
  }

  private async run(db: PGlite): Promise<Result> {
    const q = new Sql();
    const tbl = `public.${ident(this.table)}`;
    const a = "t0";
    const top = this.filters.filter((f) => f.path.length === 0);
    const whereParts = () => top.map((f) => f.sql(`${a}.${ident(f.col)}`, q.p));

    if (this.op === "select") {
      const nodes = parseSelect(this.columns);
      const obj = await objectExpr(db, q, this.table, a, nodes, this.filters, []);
      const where = [...whereParts(), ...(await innerConds(db, q, this.table, a, nodes, this.filters, []))];
      const w = where.length ? ` where ${where.join(" and ")}` : "";
      let count: number | null = null;
      if (this.countMode) {
        const c = await db.query<{ n: number }>(`select count(*)::int as n from ${tbl} ${a}${w}`, q.params);
        count = c.rows[0]?.n ?? 0;
        if (this.headOnly) return { data: null, error: null, count };
      }
      const ord = this.orders.length
        ? ` order by ${this.orders.map((o) => `${a}.${ident(o.col)} ${o.asc ? "asc" : "desc"}${o.nullsFirst === undefined ? "" : o.nullsFirst ? " nulls first" : " nulls last"}`).join(", ")}`
        : "";
      const lim = this.lim !== null ? ` limit ${Math.max(0, Math.floor(this.lim))}` : "";
      const off = this.off !== null ? ` offset ${Math.max(0, Math.floor(this.off))}` : "";
      const r = await db.query<{ r: unknown }>(`select ${obj} as r from ${tbl} ${a}${w}${ord}${lim}${off}`, q.params);
      return this.shape(r.rows.map((x) => x.r), count);
    }

    // insert / update / delete com "returning" opcional
    let core: string;
    if (this.op === "insert") {
      const cols = [...new Set(this.values.flatMap((v) => Object.keys(v)))];
      if (!cols.length) throw { message: "Nada para inserir" };
      const rows = this.values.map((v) => `(${cols.map((c) => (c in v ? q.p(enc(v[c])) : "default")).join(", ")})`);
      core = `insert into ${tbl} (${cols.map(ident).join(", ")}) values ${rows.join(", ")} returning *`;
    } else if (this.op === "update") {
      const sets = Object.entries(this.patch).map(([k, v]) => `${ident(k)} = ${q.p(enc(v))}`);
      if (!sets.length) throw { message: "Nada para atualizar" };
      const where = whereParts();
      core = `update ${tbl} ${a} set ${sets.join(", ")}${where.length ? ` where ${where.join(" and ")}` : ""} returning ${a}.*`;
    } else {
      const where = whereParts();
      core = `delete from ${tbl} ${a}${where.length ? ` where ${where.join(" and ")}` : ""} returning ${a}.*`;
    }
    const sel = this.returning ? await objectExpr(db, q, this.table, a, parseSelect(this.returning), [], []) : "null::jsonb";
    const r = await db.query<{ r: unknown }>(`with w as (${core}) select ${sel.replaceAll(`${a}.`, "w.").replace(/\bt0\b/g, "w")} as r from w`, q.params);
    if (!this.returning) return { data: null, error: null, count: null, status: this.op === "insert" ? 201 : 204 };
    return this.shape(r.rows.map((x) => x.r), null);
  }

  private shape(rows: unknown[], count: number | null): Result {
    if (this.mode === "single") {
      if (rows.length !== 1) return { data: null, error: { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116", details: `The result contains ${rows.length} rows` }, count };
      return { data: rows[0], error: null, count };
    }
    if (this.mode === "maybe") {
      if (rows.length > 1) return { data: null, error: { message: "JSON object requested, multiple rows returned", code: "PGRST116" }, count };
      return { data: rows[0] ?? null, error: null, count };
    }
    return { data: rows, error: null, count };
  }
}

/** Valores de objeto (jsonb) viram texto JSON; arrays e escalares seguem como estão. */
function enc(v: unknown) {
  if (v === undefined) return null;
  if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) return JSON.stringify(v);
  if (Array.isArray(v)) {
    if (v.some((x) => x && typeof x === "object")) return JSON.stringify(v);
    // literal de array do PostgreSQL: {"a","b"}
    return `{${v.map((x) => (x === null || x === undefined ? "NULL" : `"${String(x).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`)).join(",")}}`;
  }
  return v;
}

export async function demoRpc(role: DemoRole, uid: string | null, fn: string, args: Record<string, unknown> = {}): Promise<Result> {
  try {
    return await runAs(role, uid, async (db) => {
      const info = await fnInfo(db, fn);
      const q = new Sql();
      const named = Object.entries(args).filter(([, v]) => v !== undefined).map(([k, v]) => `${ident(k)} => ${q.p(enc(v))}`).join(", ");
      const call = `public.${ident(fn)}(${named})`;
      if (info.setof) {
        const r = await db.query<{ r: unknown }>(`select to_jsonb(x) as r from ${call} x`, q.params);
        return { data: r.rows.map((x) => x.r), error: null };
      }
      const r = await db.query<{ r: unknown }>(`select to_jsonb(${call}) as r`, q.params);
      return { data: info.void ? null : (r.rows[0]?.r ?? null), error: null };
    });
  } catch (e) {
    return { data: null, error: toPgError(e) };
  }
}
