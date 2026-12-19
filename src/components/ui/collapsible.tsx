import { ChevronDown, Plus } from "lucide-react";
import { cn } from "./cn";

/**
 * Painel recolhível nativo (<details>): funciona sem JavaScript, com teclado e leitor de tela.
 * Usado para formulários de cadastro, para a lista aparecer logo no topo no celular.
 */
export function Collapsible({ title, children, defaultOpen, icon = "plus", className }: {
  title: string; children: React.ReactNode; defaultOpen?: boolean; icon?: "plus" | "chevron"; className?: string;
}) {
  const Icon = icon === "plus" ? Plus : ChevronDown;
  return (
    <details open={defaultOpen} className={cn("group min-w-0 rounded-2xl border border-white/5 bg-graphite/70", className)}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 font-semibold text-gold-light transition hover:bg-white/[0.03] sm:px-5 [&::-webkit-details-marker]:hidden">
        <Icon className={cn("size-5 shrink-0 transition-transform", icon === "plus" ? "group-open:rotate-45" : "group-open:rotate-180")} aria-hidden />
        <span className="flex-1">{title}</span>
      </summary>
      <div className="border-t border-white/5 p-4 sm:p-5">{children}</div>
    </details>
  );
}
