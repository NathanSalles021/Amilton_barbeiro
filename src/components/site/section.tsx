import { cn } from "@/components/ui/cn";
export function Section({ id, eyebrow, title, children, className }: { id?: string; eyebrow?: string; title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("scroll-mt-20 px-5 py-20 md:py-28", className)}>
      <div className="mx-auto max-w-6xl">
        {(eyebrow || title) && (
          <div className="mb-10 md:mb-14">
            {eyebrow && <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-gold">{eyebrow}</p>}
            {title && <h2 className="font-display text-4xl uppercase leading-none tracking-wide md:text-6xl">{title}</h2>}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
