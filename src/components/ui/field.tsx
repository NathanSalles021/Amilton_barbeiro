import { cn } from "./cn";

/**
 * Campos mobile-first: 48px de altura e fonte de 16px no celular (o iOS dá zoom em campos
 * com fonte menor que 16px); mais compactos a partir de 1024px, onde o uso é com mouse.
 */
export const inputCls =
  "block w-full min-h-12 rounded-xl border border-steel bg-coal px-3.5 py-2.5 text-base text-bone placeholder:text-smoke/70 transition-colors " +
  "focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30 disabled:opacity-60 desk:min-h-11 desk:text-sm " +
  "aria-[invalid=true]:border-red-500/70 file:mr-3 file:rounded-lg file:border-0 file:bg-steel file:px-3 file:py-2 file:text-bone";

/** Campo compacto para barras de filtro (mesmas garantias de toque/zoom no celular). */
export const compactInputCls =
  "min-h-11 rounded-lg border border-steel bg-coal px-3 py-2 text-base text-bone focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30 desk:min-h-9 desk:px-2.5 desk:py-1.5 desk:text-sm";

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block min-w-0 space-y-1.5", className)}>
      <span className="text-xs font-semibold uppercase tracking-wider text-smoke">{label}</span>
      {children}
      {hint && <span className="block text-xs text-smoke/80">{hint}</span>}
    </label>
  );
}
export function Input(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cn(inputCls, p.className)} />;
}
export function Textarea(p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...p} className={cn(inputCls, p.className)} />;
}
export function Select(p: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cn(inputCls, "appearance-auto", p.className)} />;
}
/** Caixa de seleção com área de toque de 44px (o rótulo inteiro é clicável). */
export function Checkbox({ label, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg py-1 text-sm text-bone/90 desk:min-h-9">
      <input type="checkbox" {...p} className="size-5 shrink-0 accent-[#c9a45c] desk:size-4" />
      <span>{label}</span>
    </label>
  );
}
