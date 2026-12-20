"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "@/lib/types";
import { Button, type ButtonProps } from "./button";
import { cn } from "./cn";

type Action = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;

/**
 * Formulário ligado a uma server action com feedback de sucesso/erro
 * e confirmação opcional para ações importantes.
 */
export function ActionForm({
  action, children, confirm, confirmLabel = "Confirmar", className, resetOnSuccess, onSuccess, showStatus = true,
}: {
  action: Action; children: React.ReactNode; confirm?: string; confirmLabel?: string; className?: string;
  resetOnSuccess?: boolean; onSuccess?: () => void; showStatus?: boolean;
}) {
  const confirmed = useRef(false);
  const [asking, setAsking] = useState<{ submitter: HTMLElement | null } | null>(null);
  // Toast global: continua visível mesmo se o formulário sumir após a revalidação
  const [state, formAction] = useActionState(async (prev: ActionResult | null, fd: FormData) => {
    const r = await action(prev, fd);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("bdm:toast", { detail: r.ok ? { ok: true, text: r.message ?? "Salvo com sucesso." } : { ok: false, text: r.error } }));
    }
    return r;
  }, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
  }, [state, resetOnSuccess, onSuccess]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (!confirm || confirmed.current) { confirmed.current = false; return; }
        e.preventDefault();
        setAsking({ submitter: (e.nativeEvent as SubmitEvent).submitter ?? null });
      }}
    >
      {children}
      {asking && (
        <ConfirmDialog message={confirm!} confirmLabel={confirmLabel}
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            const submitter = asking.submitter;
            setAsking(null);
            confirmed.current = true;
            ref.current?.requestSubmit(submitter instanceof HTMLButtonElement ? submitter : undefined);
          }} />
      )}
      {showStatus && state && (
        <p role="status" aria-live="polite"
           className={cn("mt-3 rounded-lg px-3 py-2 text-sm", state.ok ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300")}>
          {state.ok ? (state.message ?? "Salvo com sucesso.") : state.error}
        </p>
      )}
    </form>
  );
}

export function SubmitButton({ children, pendingText = "Salvando…", ...p }: ButtonProps & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending || p.disabled} aria-busy={pending} {...p}>{pending ? pendingText : children}</Button>;
}

/** Exibe as mensagens de ActionForm no canto da tela. */
export function Toaster() {
  const [items, setItems] = useState<{ id: number; ok: boolean; text: string }[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ ok: boolean; text: string }>).detail;
      const id = Date.now() + Math.random();
      setItems((v) => [...v, { id, ...d }]);
      setTimeout(() => setItems((v) => v.filter((x) => x.id !== id)), 4500);
    };
    window.addEventListener("bdm:toast", on);
    return () => window.removeEventListener("bdm:toast", on);
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-[380px] lg:bottom-4" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} role="status" className={cn("pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-2xl ring-1 backdrop-blur",
          t.ok ? "bg-emerald-950/90 text-emerald-200 ring-emerald-500/30" : "bg-red-950/90 text-red-200 ring-red-500/30")}>{t.text}</div>
      ))}
    </div>
  );
}

/** Confirmação antes de ações importantes (excluir, desativar…): janela própria, acessível e responsiva. */
export function ConfirmDialog({ message, confirmLabel = "Confirmar", onConfirm, onCancel }: {
  message: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const danger = /exclu|remov|desativ|recus|cancel/i.test(message + confirmLabel);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onCancel(); }} aria-labelledby="confirm-title"
      className="m-0 mt-auto w-full max-w-none rounded-t-2xl border border-white/10 bg-graphite p-0 text-bone shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md sm:rounded-2xl">
      <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
        <p id="confirm-title" className="font-display text-2xl uppercase tracking-wide">Confirmar ação</p>
        <p className="mt-2 text-sm leading-relaxed text-bone/85">{message}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="subtle" onClick={onCancel} autoFocus>Voltar</Button>
          <Button type="button" variant={danger ? "danger" : "gold"} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  );
}
