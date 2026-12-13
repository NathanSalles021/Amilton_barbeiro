// Inicia o sistema em MODO DEMONSTRAÇÃO (banco embutido, sem Supabase).
//   npm run demo          -> modo desenvolvimento (recarrega ao editar o código)
//   npm run demo:prod     -> versão otimizada (mais rápida para apresentar); compila na 1ª vez
//   npm run demo:reset    -> apaga os dados da demonstração (são recriados ao abrir o site)
import { spawnSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const root = process.cwd();
const env = { ...process.env, DEMO_MODE: "1", NEXT_TELEMETRY_DISABLED: "1" };
const shell = process.platform === "win32";

if (args.includes("--reset")) {
  fs.rmSync(path.join(root, ".demo-data"), { recursive: true, force: true });
  console.log("Dados da demonstração apagados. Eles serão recriados ao abrir o site.");
  process.exit(0);
}

let mode = "dev";
if (args.includes("--prod")) {
  mode = "start";
  const stamp = path.join(root, ".next", "DEMO_BUILD");
  if (!fs.existsSync(stamp) || args.includes("--rebuild")) {
    console.log("Compilando a versão otimizada (só na primeira vez, leva 1 a 3 minutos)…");
    const r = spawnSync("npx", ["next", "build"], { stdio: "inherit", env, shell });
    if (r.status !== 0) process.exit(r.status ?? 1);
    fs.writeFileSync(stamp, new Date().toISOString());
  }
}

console.log("\n  Barbearia dos Mano · MODO DEMONSTRAÇÃO (dados fictícios)");
console.log("  Site:   http://localhost:3000");
console.log("  Painel: http://localhost:3000/admin   (dono@demo.local / demo1234)");
console.log("  Para encerrar: Ctrl + C\n");
const child = spawn("npx", ["next", mode, "-p", "3000"], { stdio: "inherit", env, shell });
child.on("exit", (code) => process.exit(code ?? 0));
