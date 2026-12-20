import { isDemoMode } from "@/lib/demo/mode";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { env } from "@/lib/env";
import "./globals.css";

// Fontes embutidas no projeto (SIL OFL): funcionam sem internet
const display = localFont({ src: "./fonts/bebas-neue-latin-400-normal.woff2", weight: "400", variable: "--font-display-family", display: "swap" });
const body = localFont({ src: "./fonts/inter-latin-wght-normal.woff2", weight: "100 900", variable: "--font-body-family", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "Barbearia dos Mano | Agende seu horário", template: "%s | Barbearia dos Mano" },
  description: "Cortes, barba e coloração com profissionais da Barbearia dos Mano. Agende seu horário online em poucos toques.",
  openGraph: { type: "website", locale: "pt_BR", siteName: "Barbearia dos Mano" },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { themeColor: "#0a0a0b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh" style={isDemoMode() ? ({ "--demo-bar": "1.5rem" } as React.CSSProperties) : undefined}>
        {isDemoMode() && (
          // Faixa no topo, dentro do fluxo da página: avisa sem cobrir botões e textos (barra fixa do celular, revisão do pedido)
          <div role="note" className="h-6 truncate bg-amber-500 px-3 py-1 text-center text-xs leading-4 font-semibold uppercase tracking-wider text-ink print:hidden">
            Modo demonstração · dados fictícios
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
