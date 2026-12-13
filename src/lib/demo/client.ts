import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DEMO_DIR, demoSecret, runAsSystem, type DemoRole } from "./db";
import { DemoQuery, demoRpc, toPgError } from "./query";
import { DEMO_SESSION_COOKIE } from "./mode";

type CookieStore = {
  get: (name: string) => { value: string } | undefined;
  set?: (name: string, value: string, opts?: Record<string, unknown>) => void;
};
type User = { id: string; email: string | null };

const sign = (v: string) => crypto.createHmac("sha256", demoSecret()).update(v).digest("hex").slice(0, 32);
export const sessionValue = (uid: string) => `${uid}.${sign(uid)}`;

/** Lê e confere o cookie de sessão da demonstração. */
export function sessionUid(cookies?: CookieStore): string | null {
  const raw = cookies?.get(DEMO_SESSION_COOKIE)?.value;
  if (!raw) return null;
  const [uid, sig] = raw.split(".");
  if (!uid || !sig || sign(uid) !== sig) return null;
  return uid;
}

const STORAGE_DIR = path.join(DEMO_DIR, "storage");
function safePath(bucket: string, p: string) {
  const full = path.resolve(STORAGE_DIR, bucket, p);
  if (!full.startsWith(path.resolve(STORAGE_DIR, bucket) + path.sep)) throw new Error("Caminho inválido");
  return full;
}
export function demoFilePath(bucket: string, p: string) { return safePath(bucket, p); }
export function demoSignedOk(bucket: string, p: string, exp: string, sig: string) {
  return Number(exp) > Date.now() / 1000 && sign(`${bucket}/${p}/${exp}`) === sig;
}

async function findUserByEmail(email: string) {
  return runAsSystem(async (db) => (await db.query<{ id: string; email: string; ok: boolean }>(
    "select id, email, true as ok from auth.users where lower(email) = lower($1)", [email])).rows[0] ?? null);
}

export function createDemoClient(opts: { role?: DemoRole; cookies?: CookieStore }) {
  const cookies = opts.cookies;
  let uid = opts.role === "service_role" ? null : sessionUid(cookies);
  const roleNow = (): DemoRole => opts.role ?? (uid ? "authenticated" : "anon");
  const setSession = (id: string | null) => {
    uid = id; // vale também para as próximas consultas deste mesmo cliente
    try {
      cookies?.set?.(DEMO_SESSION_COOKIE, id ? sessionValue(id) : "", {
        httpOnly: true, sameSite: "lax", path: "/", maxAge: id ? 60 * 60 * 24 * 7 : 0,
      });
    } catch { /* Server Component: não pode gravar cookie */ }
  };

  const createUser = async (email: string, password: string | null) => runAsSystem(async (db) => {
    const r = await db.query<{ id: string; email: string }>(
      `insert into auth.users (email, encrypted_password) values (lower($1), case when $2::text is null then null else crypt($2::text, gen_salt('bf')) end)
       on conflict (email) do nothing returning id, email`, [email, password]);
    return r.rows[0] ?? null;
  });

  return {
    from: (table: string) => new DemoQuery(table, roleNow(), uid),
    rpc: (fn: string, args?: Record<string, unknown>) => demoRpc(roleNow(), uid, fn, args),

    auth: {
      async getUser(): Promise<{ data: { user: User | null }; error: null }> {
        if (!uid) return { data: { user: null }, error: null };
        const u = await runAsSystem(async (db) => (await db.query<User>("select id, email from auth.users where id = $1", [uid])).rows[0] ?? null);
        return { data: { user: u }, error: null };
      },
      async signInWithPassword({ email, password }: { email: string; password: string }) {
        const u = await runAsSystem(async (db) => (await db.query<User>(
          "select id, email from auth.users where lower(email) = lower($1) and encrypted_password is not null and encrypted_password = crypt($2, encrypted_password)",
          [email, password])).rows[0] ?? null);
        if (!u) return { data: { user: null, session: null }, error: { message: "Invalid login credentials" } };
        setSession(u.id);
        return { data: { user: u, session: {} }, error: null };
      },
      async signOut() { setSession(null); return { error: null }; },
      // Sem servidor de e-mail na demonstração: entra direto com o e-mail informado
      async signInWithOtp({ email }: { email: string; options?: unknown }) {
        const u = (await findUserByEmail(email)) ?? (await createUser(email, null));
        if (!u) return { data: null, error: { message: "Não foi possível entrar." } };
        setSession(u.id);
        return { data: {}, error: null, demoSignedIn: true };
      },
      async resetPasswordForEmail() { return { data: {}, error: null }; },
      async exchangeCodeForSession() { return { data: {}, error: null }; },
      async updateUser({ password }: { password?: string }) {
        if (!uid || !password) return { data: { user: null }, error: { message: "Sessão inválida" } };
        await runAsSystem((db) => db.query("update auth.users set encrypted_password = crypt($2, gen_salt('bf')) where id = $1", [uid, password]));
        return { data: { user: { id: uid } }, error: null };
      },
      admin: {
        async createUser({ email, password }: { email: string; password: string; email_confirm?: boolean; user_metadata?: unknown }) {
          const u = await createUser(email, password);
          if (!u) return { data: { user: null }, error: { message: "User already registered" } };
          return { data: { user: u }, error: null };
        },
        async inviteUserByEmail() {
          return { data: { user: null }, error: { message: "No modo demonstração não há envio de e-mail: informe uma senha inicial." } };
        },
      },
    },

    storage: {
      from: (bucket: string) => ({
        async upload(p: string, file: Blob) {
          try {
            const full = safePath(bucket, p);
            fs.mkdirSync(path.dirname(full), { recursive: true });
            fs.writeFileSync(full, Buffer.from(await file.arrayBuffer()));
            return { data: { path: p }, error: null };
          } catch (e) { return { data: null, error: toPgError(e) }; }
        },
        async remove(paths: string[]) {
          for (const p of paths) { try { fs.rmSync(safePath(bucket, p), { force: true }); } catch { /* ignora */ } }
          return { data: [], error: null };
        },
        async createSignedUrl(p: string, seconds: number) {
          const exp = String(Math.floor(Date.now() / 1000) + seconds);
          const sig = sign(`${bucket}/${p}/${exp}`);
          return { data: { signedUrl: `/api/demo-files/${bucket}/${p}?exp=${exp}&sig=${sig}` }, error: null };
        },
        getPublicUrl(p: string) { return { data: { publicUrl: `/api/demo-files/${bucket}/${p}` } }; },
      }),
    },
  };
}

export type DemoClient = ReturnType<typeof createDemoClient>;
