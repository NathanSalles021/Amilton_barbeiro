"use client";
import { Button } from "@/components/ui/button";
export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-8 text-center">
      <p className="font-semibold">Não foi possível carregar esta página.</p>
      <p className="mt-1 text-sm text-smoke">Verifique sua conexão e tente novamente.</p>
      <Button className="mt-4" variant="subtle" onClick={reset}>Tentar novamente</Button>
    </div>
  );
}
