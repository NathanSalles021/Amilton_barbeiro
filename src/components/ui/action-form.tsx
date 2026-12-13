"use client";
import { useActionState, useEffect, useRef } from "react";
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
  action, children, confirm, className, resetOnSuccess, onSuccess,
}: {
  action: Action; children: React.ReactNode; confirm?: string; className?: string;
  resetOnSuccess?: boolean; onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, null);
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
      onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}
    >
      {children}
      {state && (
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
