// Auditoria responsiva automática (sem dependências): usa o Chrome/Edge instalado via DevTools Protocol.
//
//   1) Em outro terminal:  npm run demo:prod      (ou qualquer servidor do site)
//   2) npm run audit:responsivo -- [--url=http://localhost:3000] [--out=.audit] [--shots] [--only=/agendar]
//
// Para cada página × tamanho de tela, verifica: rolagem horizontal (e quais elementos a causam),
// alvos de toque < 44px, textos < 12px, campos com fonte < 16px (zoom automático no iOS),
// imagens deformadas e botões/links cortados pela borda da tela. Gera relatório em <out>/report.json
// e, com --shots, capturas de tela de cada combinação.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=") ?? d;
const BASE = arg("url", "http://localhost:3000").replace(/\/$/, "");
const OUT = path.resolve(arg("out", ".audit"));
const SHOTS = process.argv.includes("--shots");
const ONLY = arg("only", "");
const EMAIL = arg("email", "dono@demo.local");
const PASSWORD = arg("password", "demo1234");
const PORT = 9300 + Math.floor(Math.random() * 400);

export const VIEWPORTS = [
  [320, 640], [360, 800], [375, 812], [390, 844], [430, 932], // celulares
  [844, 390],                                                   // celular deitado
  [768, 1024], [1024, 768], [1366, 768], [1920, 1080],          // tablet, notebook, desktop
];

const PUBLIC = ["/", "/agendar", "/minha-conta", "/admin/login", "/pagina-que-nao-existe"];
const ADMIN = [
  "/admin", "/admin/solicitacoes", "/admin/agenda", "/admin/agenda?view=week", "/admin/agenda?view=month",
  "/admin/agendamentos/novo", "/admin/clientes", "/admin/profissionais", "/admin/servicos", "/admin/bloqueios",
  "/admin/financeiro", "/admin/cupons", "/admin/conteudo", "/admin/notificacoes", "/admin/equipe",
  "/admin/configuracoes", "/admin/site", "/admin/auditoria",
];
// Páginas de detalhe: descobertas a partir de links das listas
const DISCOVER = [
  { from: ["/admin/solicitacoes", "/admin/agenda", "/admin"], pattern: /^\/admin\/agendamentos\/[0-9a-f-]{36}$/ },
  { from: "/admin/clientes", pattern: /^\/admin\/clientes\/[0-9a-f-]{36}$/ },
  { from: "/admin/profissionais", pattern: /^\/admin\/profissionais\/[0-9a-f-]{36}$/ },
  { from: "/admin/servicos", pattern: /^\/admin\/servicos\/[0-9a-f-]{36}$/ },
];

function findChrome() {
  const c = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const hit = c.find((p) => fs.existsSync(p));
  if (!hit) throw new Error("Chrome/Edge não encontrado. Defina CHROME_PATH.");
  return hit;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  const prof = path.join(OUT, ".chrome-profile");
  const proc = spawn(findChrome(), ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "about:blank"], { stdio: "ignore" });
  let ws;
  for (let i = 0; i < 60 && !ws; i++) {
    try { ws = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl; } catch { /* aguardando */ }
    if (!ws) await sleep(250);
  }
  const sock = new WebSocket(ws);
  await new Promise((r, j) => { sock.onopen = r; sock.onerror = j; });
  let id = 0; const pending = new Map(); const events = [];
  sock.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) events.push(m);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); sock.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? "erro no navegador");
    return r.result?.result?.value;
  };
  await send("Page.enable"); await send("Runtime.enable");
  return { send, evaluate, events, close: () => { sock.close(); proc.kill(); } };
}

async function goto(b, url) {
  b.events.length = 0;
  await b.send("Page.navigate", { url });
  for (let i = 0; i < 80; i++) { if (b.events.some((e) => e.method === "Page.loadEventFired")) break; await sleep(150); }
  await sleep(600); // hidratação / animações de entrada
  await b.evaluate("document.documentElement.style.scrollBehavior='auto'");
}

// Executado dentro da página: coleta os problemas
const PROBE = String.raw`(() => {
  const vw = document.documentElement.clientWidth;
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05; };
  const label = (el) => (el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") +
    (typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".") : "") +
    " «" + (el.getAttribute("aria-label") || el.innerText || el.value || el.alt || "").trim().replace(/\s+/g, " ").slice(0, 40) + "»");
  // Elementos dentro de um contêiner com rolagem horizontal própria (carrosséis) não contam como estouro
  const inScroller = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return true; } return false; };
  const fixedAncestor = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) {
    if (getComputedStyle(p).position === "fixed") return true; } return false; };

  const overflowPx = document.documentElement.scrollWidth - vw;
  const wide = [];
  if (overflowPx > 1) for (const el of document.querySelectorAll("body *")) {
    if (!visible(el) || inScroller(el)) continue;
    const r = el.getBoundingClientRect();
    // Só a borda direita gera rolagem; elementos escondidos à esquerda (menu recolhido) não contam
    if (r.right > vw + 1 && r.left < vw) wide.push(label(el) + " [" + Math.round(r.left) + "→" + Math.round(r.right) + "]");
    if (wide.length >= 8) break;
  }

  const small = [], cut = [];
  for (const el of document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], label:has(input[type=checkbox]), label:has(input[type=radio]), label:has(input.sr-only)")) {
    if (!visible(el)) continue;
    if (el.matches("input[type=checkbox], input[type=radio], input.sr-only") && el.closest("label")) continue; // a área de toque é o label
    const r = el.getBoundingClientRect();
    if (r.right <= 0 || r.left >= vw) continue; // fora da tela (menu recolhido, slides seguintes)
    // Links dentro de texto corrido são exceção aceita (WCAG 2.5.8)
    const inline = el.tagName === "A" && getComputedStyle(el).display === "inline" && el.closest("p, li, td, dd, figcaption, span");
    if (!inline && (r.width < 43.5 || r.height < 43.5)) small.push(label(el) + " " + Math.round(r.width) + "×" + Math.round(r.height));
    if (!inScroller(el) && !fixedAncestor(el) && (r.right > vw + 1 || r.left < -1)) cut.push(label(el));
  }

  const tiny = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || !n.parentElement || !visible(n.parentElement)) continue;
    const fs = parseFloat(getComputedStyle(n.parentElement).fontSize);
    if (fs < 12) tiny.add(Math.round(fs * 10) / 10 + "px «" + n.textContent.trim().slice(0, 30) + "»");
    if (tiny.size >= 8) break;
  }

  const iosZoom = [];
  for (const el of document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea")) {
    if (visible(el) && parseFloat(getComputedStyle(el).fontSize) < 16) iosZoom.push(label(el));
  }

  const distorted = [];
  for (const img of document.querySelectorAll("img")) {
    if (!visible(img) || !img.naturalWidth) continue;
    const fit = getComputedStyle(img).objectFit;
    if (fit === "cover" || fit === "contain" || fit === "scale-down") continue;
    const r = img.getBoundingClientRect();
    const a = img.naturalWidth / img.naturalHeight, b = r.width / r.height;
    if (Math.abs(a - b) / a > 0.03) distorted.push(label(img));
  }
  const missingAlt = [...document.querySelectorAll("img:not([alt])")].length;
  const unlabeled = [...document.querySelectorAll("input:not([type=hidden]), select, textarea")].filter((el) =>
    visible(el) && !el.labels?.length && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby") && !el.title).map(label);
  return { title: document.title, overflowPx: Math.max(0, overflowPx), wide, cut, small, tiny: [...tiny], iosZoom, distorted, missingAlt, unlabeled };
})()`;

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await connect();
  const report = [];
  try {
    await b.send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    // Login no painel (formulário real; campos não controlados)
    await goto(b, `${BASE}/admin/login`);
    for (let i = 0; i < 60 && !(await b.evaluate("!!document.querySelector('input[name=password]')")); i++) await sleep(250);
    if (!(await b.evaluate("!!document.querySelector('input[name=password]')"))) {
      throw new Error(`Formulário de login não encontrado em ${await b.evaluate("location.href")}`);
    }
    await b.evaluate(`(() => { const f = document.querySelector('input[name=password]').form;
      f.querySelector('input[name=email]').value = ${JSON.stringify(EMAIL)};
      f.querySelector('input[name=password]').value = ${JSON.stringify(PASSWORD)}; f.requestSubmit(); })()`);
    for (let i = 0; i < 40; i++) { await sleep(250); if (!(await b.evaluate("location.pathname")).startsWith("/admin/login")) break; }
    const logged = !(await b.evaluate("location.pathname")).startsWith("/admin/login");
    console.log(logged ? "Login no painel: ok" : "AVISO: login no painel falhou; páginas do painel vão redirecionar.");

    const routes = [...PUBLIC, ...(logged ? ADMIN : [])];
    if (logged) for (const d of DISCOVER) {
      for (const from of [d.from].flat()) {
        await goto(b, BASE + from);
        const hrefs = await b.evaluate(`[...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'))`);
        const hit = hrefs.find((h) => d.pattern.test(h));
        if (hit) { routes.push(hit); break; }
      }
    }
    // Página privada do pedido: link secreto exibido no detalhe do agendamento
    const detail = routes.find((r) => /^\/admin\/agendamentos\/[0-9a-f-]{36}$/.test(r));
    if (detail) {
      await goto(b, BASE + detail);
      const token = await b.evaluate(`(document.body.innerText.match(/\\/agendamento\\/([0-9a-f-]{36})/) || [])[1] || null`);
      if (token) routes.push(`/agendamento/${token}`);
    }

    const list = ONLY ? routes.filter((r) => r.startsWith(ONLY)) : routes;
    for (const route of list) {
      for (const [w, h] of VIEWPORTS) {
        await b.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 768 || h < 500 });
        // Até 1024px (inclui iPad na horizontal) emula tela de toque; acima, mouse
        const touch = w <= 1024;
        await b.send("Emulation.setTouchEmulationEnabled", { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
        await b.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: touch ? "coarse" : "fine" }, { name: "hover", value: touch ? "none" : "hover" }] });
        await goto(b, BASE + route);
        const finalPath = await b.evaluate("location.pathname + location.search");
        const r = await b.evaluate(PROBE);
        // Zoom automático ao focar campo <16px só acontece no Safari de iPhone/iPad (toque)
        if (!touch) r.iosZoom = [];
        // Alvo de toque de 44px é exigência de tela de toque; no desktop é informativo
        if (!touch) r.small = [];
        const item = { route, viewport: `${w}x${h}`, finalPath, ...r };
        report.push(item);
        if (SHOTS) {
          const shot = await b.send("Page.captureScreenshot", { format: "jpeg", quality: 60, captureBeyondViewport: false });
          const name = `${route.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"}__${w}x${h}.jpg`;
          fs.writeFileSync(path.join(OUT, name), Buffer.from(shot.result.data, "base64"));
        }
        const flags = [
          r.overflowPx > 1 && `rolagem horizontal ${r.overflowPx}px`, r.cut.length && `${r.cut.length} cortado(s)`,
          r.small.length && `${r.small.length} alvo(s) <44px`, r.tiny.length && `${r.tiny.length} texto(s) <12px`,
          r.iosZoom.length && `${r.iosZoom.length} campo(s) <16px`, r.distorted.length && `${r.distorted.length} imagem(ns) deformada(s)`,
          r.unlabeled.length && `${r.unlabeled.length} campo(s) sem rótulo`,
        ].filter(Boolean);
        console.log(`${flags.length ? "✗" : "✓"} ${route} @ ${w}x${h}${flags.length ? " — " + flags.join(", ") : ""}`);
      }
    }
  } finally {
    b.close();
  }
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
  const bad = report.filter((r) => r.overflowPx > 1 || r.cut.length || r.iosZoom.length || r.distorted.length);
  console.log(`\n${report.length} verificações · ${bad.length} com problema grave (rolagem horizontal, corte, zoom iOS ou imagem deformada)`);
  console.log(`Relatório: ${path.join(OUT, "report.json")}`);
  process.exitCode = bad.length ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exit(1); });
