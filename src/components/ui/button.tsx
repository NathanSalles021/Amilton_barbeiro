import Link from "next/link";
import { cn } from "./cn";

type Variant = "gold" | "outline" | "ghost" | "danger" | "subtle";
const base =
  "inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-50 disabled:pointer-events-none [-webkit-tap-highlight-color:transparent]";
const variants: Record<Variant, string> = {
  gold: "bg-gradient-to-br from-gold-light via-gold to-gold-dark text-ink shadow-[0_8px_30px_-8px_rgba(201,164,92,0.6)] hover:brightness-110",
  outline: "border border-gold/50 text-gold-light hover:bg-gold/10",
  ghost: "text-bone/80 hover:text-bone hover:bg-white/5",
  danger: "bg-red-600/90 text-white hover:bg-red-600",
  subtle: "bg-steel text-bone hover:bg-steel/80",
};
// Mobile-first: no celular/tablet todo botão tem pelo menos 44px de altura (área de toque);
// a partir de 1024px (mouse) o tamanho "sm" fica compacto.
const sizes = { sm: "min-h-11 px-4 text-sm desk:min-h-9 desk:px-3", md: "min-h-11 px-5 text-sm", lg: "min-h-14 px-7 text-base tracking-wide" };

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: keyof typeof sizes;
}
export function Button({ variant = "gold", size = "md", className, ...p }: ButtonProps) {
  return <button className={cn(base, variants[variant], sizes[size], className)} {...p} />;
}
export function ButtonLink({
  href, variant = "gold", size = "md", className, children, ...p
}: { href: string; variant?: Variant; size?: keyof typeof sizes; className?: string; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const cls = cn(base, variants[variant], sizes[size], className);
  if (/^(https?:|mailto:|tel:)/.test(href))
    return <a href={href} className={cls} {...p}>{children}</a>;
  return <Link href={href} className={cls} {...p}>{children}</Link>;
}
