import "server-only";
import { createClient } from "@/lib/supabase/server";
import { check } from "./run";

const ORDERABLE = { services: "name", barbers: "name", gallery_images: "created_at" } as const;
export type OrderableTable = keyof typeof ORDERABLE;

/**
 * Move um item uma posição para cima/baixo na ordem de exibição do site.
 * Reescreve display_order de 10 em 10 para a lista ficar sempre consistente.
 */
export async function moveRow(table: OrderableTable, id: string, dir: "up" | "down") {
  const sb = await createClient();
  const rows = check(await sb.from(table).select("id, display_order").order("display_order").order(ORDERABLE[table])) as { id: string; display_order: number }[];
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) throw new Error("NOT_FOUND");
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= rows.length) return; // já está na ponta
  [rows[i], rows[j]] = [rows[j], rows[i]];
  for (const [k, r] of rows.entries()) {
    const order = (k + 1) * 10;
    if (r.display_order !== order) check(await sb.from(table).update({ display_order: order }).eq("id", r.id));
  }
}
