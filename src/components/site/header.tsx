"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarCheck, Menu, X } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { WhatsAppIcon } from "./icons";

export type NavLink = { href: string; label: string };

export function SiteHeader({ name, logoUrl, links, whatsapp }: {
  name: string; logoUrl: string | null; links: NavLink[]; whatsapp?: string | null;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  // Menu aberto: trava a rolagem da página e fecha com Esc
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <header className={cn("fixed inset-x-0 z-40 transition-all", scrolled ? "top-0" : "top-[var(--demo-bar,0px)]", scrolled && !open ? "border-b border-white/5 bg-ink/90 backdrop-blur" : "bg-transparent")}>
      <div className="relative z-10 mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex min-h-11 items-center gap-3" aria-label={name} onClick={() => setOpen(false)}>
          {logoUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={logoUrl} alt={name} className="h-10 w-auto" />
            : <span className="font-display text-2xl tracking-wider"><span className="text-gold-gradient">Barbearia</span> dos Mano</span>}
        </Link>
        <nav className="hidden items-center gap-6 lg:flex" aria-label="Principal">
          {links.map((l) => <a key={l.href} href={l.href} className="inline-flex min-h-11 items-center text-sm text-bone/75 transition hover:text-gold-light desk:min-h-0">{l.label}</a>)}
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener" aria-label="Falar no WhatsApp"
              className="grid size-9 place-items-center rounded-full border border-white/10 text-emerald-400 transition hover:border-emerald-400/50">
              <WhatsAppIcon className="size-4" />
            </a>
          )}
          <Link href="/agendar" className="inline-flex min-h-11 items-center rounded-lg bg-gold px-4 text-sm desk:min-h-9 font-semibold text-ink transition hover:bg-gold-light">Agendar</Link>
        </nav>
        <button type="button" className="-mr-2 grid size-11 place-items-center rounded-lg lg:hidden" onClick={() => setOpen(!open)} aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open} aria-controls="menu-movel">
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {/* Menu móvel em tela cheia, com links numerados */}
      <div id="menu-movel" className={cn("fixed inset-0 bg-ink bg-grain px-5 pb-8 pt-24 transition duration-300 lg:hidden",
        open ? "visible opacity-100" : "invisible opacity-0")} aria-hidden={!open}>
        <nav aria-label="Menu móvel" className="mx-auto flex h-full max-w-md flex-col">
          <p className="mb-6 text-xs font-semibold uppercase tracking-[0.3em] text-gold">Navegue</p>
          <ol className="divide-y divide-white/5 border-y border-white/5">
            {links.map((l, i) => (
              <li key={l.href}>
                <a href={l.href} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}
                  className="group flex items-center gap-4 py-4">
                  <span className="font-display text-lg text-gold/70">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex-1 font-display text-3xl uppercase tracking-wide">{l.label}</span>
                  <ArrowRight className="size-5 text-smoke transition group-hover:translate-x-1 group-hover:text-gold-light" />
                </a>
              </li>
            ))}
          </ol>
          <div className="mt-auto grid gap-3 pt-8">
            <Link href="/agendar" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}
              className="flex h-14 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-gold-light via-gold to-gold-dark font-semibold text-ink">
              <CalendarCheck className="size-5" /> Agendar meu horário
            </Link>
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener" tabIndex={open ? 0 : -1}
                className="flex h-14 items-center justify-center gap-2 rounded-xl bg-steel font-semibold">
                <WhatsAppIcon className="size-5 text-emerald-400" /> Falar no WhatsApp
              </a>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
