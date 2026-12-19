"use client";
import { useEffect, useRef } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: TurnstileApi } }

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC; s.async = true; s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error("turnstile")); };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * Captcha invisível (Cloudflare Turnstile). Só aparece se a verificação exigir interação.
 * Dentro de um <form>, grava o token no campo oculto "cf-turnstile-response" e se renova a cada envio.
 * Fora de formulário, use onToken e mude resetSignal após cada envio.
 * Sem NEXT_PUBLIC_TURNSTILE_SITE_KEY, não renderiza nada.
 */
export function Turnstile({ onToken, resetSignal, action }: { onToken?: (token: string | null) => void; resetSignal?: number; action?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  const cb = useRef(onToken);
  cb.current = onToken;

  useEffect(() => {
    if (!SITE_KEY || !ref.current) return;
    let cancelled = false;
    const el = ref.current;
    loadScript().then(() => {
      if (cancelled || !window.turnstile) return;
      id.current = window.turnstile.render(el, {
        sitekey: SITE_KEY,
        action,
        appearance: "interaction-only",
        theme: "dark",
        language: "pt-br",
        callback: (t: string) => cb.current?.(t),
        "expired-callback": () => cb.current?.(null),
        "error-callback": () => cb.current?.(null),
      });
    }).catch(() => cb.current?.(null));

    // Token é de uso único: renova depois de cada envio do formulário
    const form = el.closest("form");
    const onSubmit = () => setTimeout(() => { if (id.current) window.turnstile?.reset(id.current); }, 300);
    form?.addEventListener("submit", onSubmit);
    return () => {
      cancelled = true;
      form?.removeEventListener("submit", onSubmit);
      if (id.current) window.turnstile?.remove(id.current);
      id.current = null;
    };
  }, [action]);

  useEffect(() => {
    if (resetSignal && id.current) { cb.current?.(null); window.turnstile?.reset(id.current); }
  }, [resetSignal]);

  if (!SITE_KEY) return null;
  return <div ref={ref} className="flex justify-center empty:hidden" />;
}
