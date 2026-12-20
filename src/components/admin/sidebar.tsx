"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3, Bell, CalendarDays, ClipboardCheck, Cog, History, Image as ImageIcon, LogOut, Menu, Scissors,
  ShieldCheck, Ban, Tag, UserRound, Users, Wallet, X, Paintbrush, Store,
} from "lucide-react";
import { cn } from "@/components/ui/cn";

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };
const ICONS = {
  site: Paintbrush, info: Store,
  dashboard: BarChart3, requests: ClipboardCheck, calendar: CalendarDays, barbers: UserRound, customers: Users,
  services: Scissors, blocks: Ban, finance: Wallet, content: ImageIcon, notifications: Bell, team: ShieldCheck,
  settings: Cog, audit: History, coupons: Tag,
};
// Atalhos da barra inferior no celular (os que o usuário tiver permissão), mais o botão "Mais"
const BOTTOM = ["/admin", "/admin/solicitacoes", "/admin/agenda", "/admin/clientes"];
const SHORT: Record<string, string> = { "/admin": "Início", "/admin/solicitacoes": "Pedidos", "/admin/clientes": "Clientes" };

export function Sidebar({ items, userName, roleLabel, signOut }: { items: NavItem[]; userName: string; roleLabel: string; signOut: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  const notifications = items.find((i) => i.href === "/admin/notificacoes");
  const bottom = BOTTOM.map((h) => items.find((i) => i.href === h)).filter((i): i is NavItem => Boolean(i)).slice(0, 4);
  const moreActive = !bottom.some((b) => isActive(b.href));

  // Fecha ao trocar de página
  useEffect(() => { setOpen(false); }, [path]);
  // Gaveta aberta (celular/tablet): trava a rolagem, Esc fecha, foco no botão de fechar
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const menuBtn = menuRef.current;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      menuBtn?.focus();
    };
  }, [open]);

  return (
    <>
      {/* Barra superior (celular/tablet) */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-white/5 bg-ink/95 px-2 backdrop-blur lg:hidden">
        <button ref={menuRef} onClick={() => setOpen(true)} aria-label="Abrir menu" aria-expanded={open} aria-controls="painel-menu"
          className="grid size-11 place-items-center rounded-xl hover:bg-white/5"><Menu /></button>
        <Link href="/admin" className="flex min-h-11 flex-1 items-center justify-center truncate font-display text-xl tracking-wider"><span className="truncate"><span className="text-gold-gradient">Painel</span> dos Mano</span></Link>
        {notifications ? (
          <Link href={notifications.href} aria-label={`Notificações${notifications.badge ? ` (${notifications.badge} na fila)` : ""}`}
            className="relative grid size-11 place-items-center rounded-xl hover:bg-white/5">
            <Bell className="size-5" />
            {!!notifications.badge && <span className="absolute right-1.5 top-1.5 min-w-5 rounded-full bg-gold px-1 text-center text-xs font-bold leading-5 text-ink">{notifications.badge > 99 ? "99+" : notifications.badge}</span>}
          </Link>
        ) : <span className="size-11" />}
      </header>

      {/* Fundo escurecido da gaveta */}
      <div className={cn("fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] transition-opacity lg:hidden", open ? "opacity-100" : "pointer-events-none opacity-0")}
        onClick={() => setOpen(false)} aria-hidden />

      {/* Menu lateral: fixo no computador, gaveta no celular/tablet */}
      <aside id="painel-menu" aria-label="Menu do painel"
        className={cn("fixed inset-y-0 left-0 z-50 flex w-[min(86vw,18rem)] flex-col border-r border-white/5 bg-coal transition-[transform,visibility] duration-300 lg:visible lg:w-64 lg:translate-x-0",
          open ? "visible translate-x-0 shadow-2xl" : "invisible -translate-x-full")}>
        <div className="flex h-16 shrink-0 items-center justify-between pl-5 pr-2">
          <Link href="/admin" className="inline-flex min-h-11 items-center font-display text-2xl tracking-wider"><span className="truncate"><span className="text-gold-gradient">Painel</span> dos Mano</span></Link>
          <button ref={closeRef} className="grid size-11 place-items-center rounded-xl hover:bg-white/5 lg:hidden" onClick={() => setOpen(false)} aria-label="Fechar menu"><X className="size-5" /></button>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-3" aria-label="Painel">
          {items.map((it) => {
            const Icon = ICONS[it.icon];
            const active = isActive(it.href);
            return (
              <Link key={it.href} href={it.href}
                className={cn("flex min-h-12 items-center gap-3 rounded-xl px-3 text-[0.95rem] transition desk:min-h-10 lg:rounded-lg lg:text-sm",
                  active ? "bg-gold/15 text-gold-light" : "text-bone/80 hover:bg-white/5 hover:text-bone")}
                aria-current={active ? "page" : undefined}>
                <Icon className="size-5 shrink-0 lg:size-4.5" aria-hidden />
                <span className="flex-1">{it.label}</span>
                {!!it.badge && <span className="rounded-full bg-gold px-2 text-xs font-bold text-ink" aria-label={`${it.badge} pendente(s)`}>{it.badge}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="shrink-0 border-t border-white/5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm">
          <p className="truncate font-medium">{userName}</p>
          <p className="text-xs text-smoke">{roleLabel}</p>
          <form action={signOut}>
            <button className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg pr-3 text-smoke hover:text-bone desk:min-h-9"><LogOut className="size-4" /> Sair</button>
          </form>
        </div>
      </aside>

      {/* Navegação inferior (celular/tablet) */}
      <nav aria-label="Atalhos do painel"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-coal/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${bottom.length + 1}, minmax(0, 1fr))` }}>
          {bottom.map((it) => {
            const Icon = ICONS[it.icon];
            const active = isActive(it.href);
            return (
              <li key={it.href}>
                <Link href={it.href} aria-current={active ? "page" : undefined}
                  className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition",
                    active ? "text-gold-light" : "text-smoke hover:text-bone")}>
                  <span className="relative">
                    <Icon className="size-5" aria-hidden />
                    {!!it.badge && <span className="absolute -right-3 -top-2 min-w-5 rounded-full bg-gold px-1 text-center text-xs font-bold leading-5 text-ink">{it.badge > 99 ? "99+" : it.badge}</span>}
                  </span>
                  <span className="max-w-full truncate px-1">{SHORT[it.href] ?? it.label}</span>
                  {active && <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-gold" aria-hidden />}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="painel-menu"
              className={cn("relative flex h-16 w-full flex-col items-center justify-center gap-1 text-xs font-medium transition",
                moreActive ? "text-gold-light" : "text-smoke hover:text-bone")}>
              <Menu className="size-5" aria-hidden />
              <span>Mais</span>
              {moreActive && <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-gold" aria-hidden />}
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
