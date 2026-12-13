import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import { env } from "@/lib/env";
import "./globals.css";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"], variable: "--font-display-family", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-body-family", display: "swap" });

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
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
