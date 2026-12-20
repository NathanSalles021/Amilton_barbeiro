import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDevAccount } from "./admin-access";

/**
 * PREPARAÇÃO DA FASE 2 — conta do proprietário identificada por CPF.
 * (Ainda não ligada a nenhuma tela: o login definitivo será ativado depois.)
 *
 * Regras de segurança:
 *  - CPF é só o IDENTIFICADOR. A autenticação continua sendo do Supabase Auth (senha forte com hash
 *    bcrypt feito pelo próprio Supabase; nunca guardamos senha).
 *  - O CPF nunca é gravado em texto: guardamos HMAC-SHA256(CPF, OWNER_CPF_PEPPER). O segredo fica
 *    só no servidor, então quem tiver acesso ao banco não consegue testar CPFs para descobri-lo.
 *  - Só um CPF previamente autorizado (tabela owner_enrollment, inacessível pela API pública) pode
 *    criar a PRIMEIRA conta de proprietário, e só enquanto não existir proprietário real.
 *  - Toda verificação acontece aqui no servidor, com a chave secreta.
 */

export function normalizeCpf(v: string): string {
  return v.replace(/\D/g, "");
}

/** Valida os dígitos verificadores (rejeita 000.000.000-00, 111… etc.). */
export function isValidCpf(v: string): boolean {
  const c = normalizeCpf(v);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(c[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

function pepper(): string {
  const p = process.env.OWNER_CPF_PEPPER ?? "";
  if (p.length < 32) throw new Error("OWNER_CPF_PEPPER ausente ou curto (mínimo 32 caracteres).");
  return p;
}

/** Impressão digital do CPF (o que vai para o banco). */
export function cpfHmac(cpf: string): string {
  if (!isValidCpf(cpf)) throw new Error("CPF inválido.");
  return createHmac("sha256", pepper()).update(normalizeCpf(cpf)).digest("hex");
}

export function sameHmac(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex"), y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

export type EnrollmentCheck = "allowed" | "invalid_cpf" | "not_authorized" | "already_claimed" | "owner_exists";

/**
 * Pode criar a primeira conta de proprietário com este CPF?
 * Usado pela futura tela de "primeiro acesso" (fase 2). Respostas genéricas devem ser mostradas ao
 * usuário (ex.: "não autorizado"), para não revelar quais CPFs existem.
 */
export async function checkOwnerEnrollment(cpf: string): Promise<EnrollmentCheck> {
  if (!isValidCpf(cpf)) return "invalid_cpf";
  const admin = createAdminClient();
  const { data: owners } = await admin.from("profiles").select("email").eq("role", "owner").eq("active", true);
  if ((owners ?? []).some((o) => !isDevAccount(o.email))) return "owner_exists";
  const { data: row } = await admin.from("owner_enrollment").select("cpf_hmac, claimed_at").eq("cpf_hmac", cpfHmac(cpf)).maybeSingle();
  if (!row) return "not_authorized";
  if (row.claimed_at) return "already_claimed";
  return "allowed";
}
