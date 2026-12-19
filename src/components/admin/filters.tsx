import Link from "next/link";
import { cn } from "@/components/ui/cn";
import { compactInputCls } from "@/components/ui/field";

/** Barra de filtros (GET): 2 colunas no celular, uma linha a partir de 640px. */
export function FilterForm({ action, label, children, className }: { action: string; label: string; children: React.ReactNode; className?: string }) {
  return (
    <form action={action} aria-label={label} className={cn("mb-6 grid grid-cols-2 items-end gap-2 text-sm sm:flex sm:flex-wrap", className)}>
      {children}
    </form>
  );
}

export function FilterField({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={cn("min-w-0 space-y-1", wide && "col-span-2 sm:col-span-1")}>
      <span className="block text-xs text-smoke">{label}</span>
      {children}
    </label>
  );
}

/** Classe dos campos de filtro (largura total no celular). */
export const filterInputCls = cn(compactInputCls, "w-full sm:w-auto");

export function FilterActions({ reset, resetLabel = "Limpar" }: { reset?: string; resetLabel?: string }) {
  return (
    <div className="col-span-2 flex gap-2 sm:col-span-1">
      <button className="min-h-11 flex-1 rounded-lg bg-steel px-4 font-medium hover:bg-steel/80 sm:flex-none desk:min-h-9">Aplicar</button>
      {reset && <Link href={reset} className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-smoke hover:text-bone desk:min-h-9">{resetLabel}</Link>}
    </div>
  );
}
