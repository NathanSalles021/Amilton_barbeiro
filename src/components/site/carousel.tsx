"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/components/ui/cn";

/**
 * Carrossel horizontal com rolagem por toque (scroll-snap) e setas.
 * Os filhos devem ser os cards; a largura de cada card é definida por itemClassName.
 */
export function Carousel({ children, label, itemClassName, className }: {
  children: React.ReactNode[]; label: string; itemClassName?: string; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const [index, setIndex] = useState(0);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    const first = el.firstElementChild as HTMLElement | null;
    const step = first ? first.offsetWidth + 16 : el.clientWidth;
    setIndex(Math.round(el.scrollLeft / step));
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { el?.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [update]);

  const move = (dir: number) => {
    const el = ref.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const step = first ? first.offsetWidth + 16 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  const total = children.length;
  return (
    <div className={cn("relative", className)} role="region" aria-roledescription="carrossel" aria-label={label}>
      <div ref={ref} className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 no-scrollbar md:mx-0 md:scroll-px-0 md:px-0">
        {children.map((child, i) => (
          <div key={i} className={cn("shrink-0 snap-start", itemClassName)} aria-roledescription="slide" aria-label={`${i + 1} de ${total}`}>
            {child}
          </div>
        ))}
      </div>
      {total > 1 && !(edges.start && edges.end) && (
        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="font-display text-xl tracking-widest text-smoke" aria-live="polite">
            <span className="text-gold-light">{String(Math.min(index + 1, total)).padStart(2, "0")}</span> / {String(total).padStart(2, "0")}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => move(-1)} disabled={edges.start} aria-label="Anterior"
              className="grid size-11 place-items-center rounded-full border border-gold/40 text-gold-light transition hover:bg-gold/10 disabled:opacity-30">
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" onClick={() => move(1)} disabled={edges.end} aria-label="Próximo"
              className="grid size-11 place-items-center rounded-full border border-gold/40 text-gold-light transition hover:bg-gold/10 disabled:opacity-30">
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
