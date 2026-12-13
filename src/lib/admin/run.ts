import "server-only";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/errors";
import type { ActionResult } from "@/lib/types";

/** Executa uma ação administrativa com tratamento de erro padronizado. */
export async function run<T>(fn: () => Promise<T>, opts: { revalidate?: string[]; message?: string } = {}): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    for (const p of opts.revalidate ?? ["/admin"]) revalidatePath(p, "layout");
    return { ok: true, data, message: opts.message };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
}

/** Lança o erro do Supabase (para ser traduzido por friendlyError). */
export function check<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data;
}

export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};
export const optStr = (fd: FormData, k: string) => str(fd, k) || null;
export const num = (fd: FormData, k: string) => {
  const v = str(fd, k);
  if (v === "") return null;
  const n = Number(v.replace(",", "."));
  if (!Number.isFinite(n)) throw new Error(`Campo inválido: ${k}`);
  return n;
};
/** "45,00" / "45" -> 4500 */
export const cents = (fd: FormData, k: string) => {
  const n = num(fd, k);
  if (n === null || n < 0) throw new Error("INVALID_AMOUNT");
  return Math.round(n * 100);
};
