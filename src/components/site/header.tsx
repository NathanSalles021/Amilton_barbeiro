"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/components/ui/cn";

const links = [
  { href: "#sobre", label: "A barbearia" },
  { href: "#equipe", label: "Equipe" },
  { href: "#servicos", label: "Serviços" },
  { href: "#galeria", label: "Galeria" },
  { href: "#contato", label: "Contato" },
];

export function SiteHeader({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={cn("fixed inset-x-0 top-0 z-40 transition-all", scrolled || open ? "bg-ink/90 backdrop-blur border-b border-white/5" : "bg-transparent")}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-3" aria-label={name}>
          {logoUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={logoUrl} alt={name} className="h-10 w-auto" />
            : <span className="font-display text-2xl tracking-wider"><span className="text-gold-gradient">Barbearia</span> dos Mano</span>}
        </Link>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Principal">
          {links.map((l) => <a key={l.href} href={l.href} className="text-sm text-bone/75 hover:text-gold-light">{l.label}</a>)}
          <Link href="/agendar" className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-ink hover:bg-gold-light">Agendar</Link>
        </nav>
        <button className="md:hidden p-2" onClick={() => setOpen(!open)} aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-white/5 px-5 pb-5 md:hidden" aria-label="Menu móvel">
          {links.map((l) => <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block py-3 text-bone/85">{l.label}</a>)}
        </nav>
      )}
    </header>
  );
}
