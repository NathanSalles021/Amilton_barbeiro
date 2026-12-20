// Gera o SQL que AUTORIZA um CPF a criar a primeira conta de proprietário (fase 2).
// O CPF não é impresso nem salvo: só o HMAC, calculado com OWNER_CPF_PEPPER (o mesmo do servidor).
//
//   OWNER_CPF_PEPPER=... node scripts/autorizar-cpf-proprietario.mjs 123.456.789-09
//
// Depois rode o SQL impresso no Supabase (SQL Editor). Nada é enviado automaticamente.
import { createHmac } from "node:crypto";

const cpf = (process.argv[2] ?? "").replace(/\D/g, "");
const pepper = process.env.OWNER_CPF_PEPPER ?? "";
if (pepper.length < 32) { console.error("Defina OWNER_CPF_PEPPER (mínimo 32 caracteres), igual ao do servidor."); process.exit(1); }
const dv = (len) => { let s = 0; for (let i = 0; i < len; i++) s += Number(cpf[i]) * (len + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf) || dv(9) !== Number(cpf[9]) || dv(10) !== Number(cpf[10])) { console.error("CPF inválido."); process.exit(1); }
const h = createHmac("sha256", pepper).update(cpf).digest("hex");
console.log(`insert into public.owner_enrollment (cpf_hmac, note) values ('${h}', 'Proprietário principal') on conflict do nothing;`);
