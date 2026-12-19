import { Scissors } from "lucide-react";

/** Faixa contínua com os nomes dos serviços (decorativa; a lista completa está na seção Serviços). */
export function Marquee({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={hidden || undefined}>
      {items.map((t, i) => (
        <li key={`${t}-${i}`} className="flex items-center gap-10 whitespace-nowrap font-display text-2xl uppercase tracking-[0.15em] text-ink md:text-3xl">
          {t}<Scissors className="size-5 shrink-0 text-ink/50" aria-hidden />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="overflow-hidden border-y border-gold-dark bg-gradient-to-r from-gold-dark via-gold to-gold-light py-4">
      <div className="flex w-max animate-marquee">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
