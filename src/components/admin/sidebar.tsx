"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3, Bell, CalendarDays, ClipboardCheck, Cog, History, Image as ImageIcon, LogOut, Menu, Scissors,
  ShieldCheck, Ban, Tag, UserRound, Users, Wallet, X,
} from "lucide-react";
import { cn } from "@/components/ui/cn";

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };
const ICONS = {
  dashboard: BarChart3, requests: ClipboardCheck, calendar: CalendarDays, barbers: UserRound, customers: Users,
  services: Scissors, blocks: Ban, finance: Wallet, content: ImageIcon, notifications: Bell, team: ShieldCheck,
  settings: Cog, audit: History, coupons: Tag,
};

export function Sidebar({ items, userName, roleLabel, signOut }: { items: NavItem[]; userName: string; roleLabel: string; signOut: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3" aria-label="Painel">
      {items.map((it) => {
        const Icon = ICONS[it.icon];
        return (
          <Link key={it.href} href={it.href} onClick={() => setOpen(false)}
            className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition",
              isActive(it.href) ? "bg-gold/15 text-gold-light" : "text-bone/75 hover:bg-white/5 hover:text-bone")}
            aria-current={isActive(it.href) ? "page" : undefined}>
            <Icon className="size-4.5 shrink-0" />
            <span className="flex-1">{it.label}</span>
            {!!it.badge && <span className="rounded-full bg-gold px-2 text-xs font-bold text-ink">{it.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
  const footer = (
    <div className="border-t border-white/5 p-4 text-sm">
      <p className="truncate font-medium">{userName}</p>
      <p className="text-xs text-smoke">{roleLabel}</p>
      <form action={signOut}><button className="mt-3 inline-flex items-center gap-2 text-smoke hover:text-bone"><LogOut className="size-4" /> Sair</button></form>
    </div>
  );
  return (
    <>
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/5 bg-ink/95 px-4 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Abrir menu" className="p-1.5"><Menu /></button>
        <span className="font-display text-xl tracking-wider"><span className="text-gold-gradient">Painel</span> dos Mano</span>
        <span className="w-8" />
      </div>
      {open && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/5 bg-coal transition-transform lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/admin" className="font-display text-2xl tracking-wider"><span className="text-gold-gradient">Painel</span> dos Mano</Link>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Fechar menu"><X className="size-5" /></button>
        </div>
        {nav}
        {footer}
      </aside>
    </>
  );
}
