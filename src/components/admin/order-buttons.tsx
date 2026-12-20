"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { ActionForm } from "@/components/ui/action-form";
import type { ActionResult } from "@/lib/types";

type Action = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;

/** Botões ↑ ↓ para mudar a ordem de exibição no site (alvos de 44px no toque). */
export function OrderButtons({ id, action, first, last, label }: { id: string; action: Action; first: boolean; last: boolean; label: string }) {
  const btn = "grid size-11 place-items-center rounded-lg border border-steel text-smoke transition hover:border-gold/50 hover:text-gold-light disabled:opacity-30 desk:size-8";
  return (
    <div className="flex shrink-0 gap-1">
      {/* Um formulário por direção: o valor vai em campo oculto (não depende do botão clicado) */}
      {(["up", "down"] as const).map((dir) => (
        <ActionForm key={dir} action={action} showStatus={false}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="dir" value={dir} />
          <button type="submit" disabled={dir === "up" ? first : last} className={btn} aria-label={`Mover ${label} para ${dir === "up" ? "cima" : "baixo"}`}>
            {dir === "up" ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
          </button>
        </ActionForm>
      ))}
    </div>
  );
}

/** Ativar/desativar com confirmação ao desativar. */
export function ActiveToggle({ id, active, action, label }: { id: string; active: boolean; action: Action; label: string }) {
  return (
    <ActionForm action={action} showStatus={false} confirm={active ? `Desativar ${label}? Ele deixa de aparecer no site e no agendamento. O histórico é mantido.` : undefined} confirmLabel="Desativar">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="active" value={active ? "0" : "1"} />
      <button type="submit" role="switch" aria-checked={active} aria-label={`${active ? "Desativar" : "Ativar"} ${label}`}
        className="flex min-h-11 items-center gap-2 rounded-lg px-1 text-xs text-smoke desk:min-h-8">
        <span className={`relative h-6 w-10 rounded-full transition ${active ? "bg-emerald-500/80" : "bg-steel"}`}>
          <span className={`absolute top-0.5 size-5 rounded-full bg-bone shadow transition-all ${active ? "left-[1.125rem]" : "left-0.5"}`} />
        </span>
        <span className="w-12 text-left">{active ? "Ativo" : "Inativo"}</span>
      </button>
    </ActionForm>
  );
}
