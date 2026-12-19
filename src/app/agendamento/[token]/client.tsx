"use client";
import { useState, useTransition } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { acceptSuggestionAction, cancelBookingAction, uploadReceiptAction } from "./actions";

export function CopyButton({ value, label = "Copiar chave" }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button variant="outline" size="sm" type="button"
      onClick={async () => { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 2000); }}>
      {done ? <><Check className="size-4" /> Copiado</> : <><Copy className="size-4" /> {label}</>}
    </Button>
  );
}

function useRpcButton(fn: (t: string) => Promise<{ ok: boolean; error?: string; message?: string }>, token: string, confirmText?: string) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = () => {
    if (confirmText && !window.confirm(confirmText)) return;
    start(async () => {
      const r = await fn(token);
      setMsg({ ok: r.ok, text: r.ok ? (r.message ?? "Feito.") : (r.error ?? "Erro") });
    });
  };
  return { pending, msg, run };
}

export function AcceptSuggestion({ token }: { token: string }) {
  const { pending, msg, run } = useRpcButton(acceptSuggestionAction, token);
  return (
    <div>
      <Button onClick={run} disabled={pending} className="w-full">{pending ? "Enviando…" : "Aceitar horário sugerido"}</Button>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p>}
    </div>
  );
}

export function CancelBooking({ token }: { token: string }) {
  const { pending, msg, run } = useRpcButton(cancelBookingAction, token, "Tem certeza que deseja cancelar este agendamento?");
  return (
    <div>
      <Button variant="ghost" onClick={run} disabled={pending} className="w-full text-red-300">{pending ? "Cancelando…" : "Cancelar agendamento"}</Button>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</p>}
    </div>
  );
}

export function ReceiptUpload({ token }: { token: string }) {
  return (
    <ActionForm action={uploadReceiptAction} resetOnSuccess className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <label className="block space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-smoke">Comprovante (imagem ou PDF)</span>
        <input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf" required
          className="block w-full min-h-11 text-sm text-smoke file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border-0 file:bg-steel file:px-4 file:text-bone" />
      </label>
      <SubmitButton size="sm" pendingText="Enviando…" className="w-full sm:w-auto">Enviar comprovante</SubmitButton>
    </ActionForm>
  );
}
