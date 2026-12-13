import { cn } from "./cn";

export const inputCls =
  "w-full rounded-xl border border-steel bg-coal px-3.5 py-2.5 text-sm text-bone placeholder:text-smoke/70 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30 disabled:opacity-60";

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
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
export function Checkbox({ label, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex items-center gap-2.5 text-sm text-bone/90">
      <input type="checkbox" {...p} className="size-4 accent-[#c9a45c]" />
      {label}
    </label>
  );
}
