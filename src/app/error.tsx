"use client";
import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";

/** Falha inesperada no site público (ex.: banco fora do ar): mensagem clara, em português, com saída. */
export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="grid min-h-dvh place-items-center bg-grain px-6 text-center">
      <div className="max-w-sm">
        <p className="font-display text-5xl uppercase text-gold-gradient">Ops!</p>
        <h1 className="mt-3 font-semibold">Não foi possível carregar esta página agora.</h1>
        <p className="mt-2 text-sm text-smoke">Verifique sua conexão e tente de novo. Se o problema continuar, fale com a barbearia.</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button onClick={reset}><RotateCcw className="size-4" /> Tentar novamente</Button>
          <ButtonLink href="/" variant="outline">Voltar ao início</ButtonLink>
        </div>
        {error.digest && <p className="mt-6 text-xs text-smoke/70">Código: {error.digest}</p>}
      </div>
    </main>
  );
}
