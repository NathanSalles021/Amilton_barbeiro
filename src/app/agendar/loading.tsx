import { Skeleton } from "@/components/ui/card";

/** Enquanto o servidor busca serviços e profissionais: mesmo esqueleto da página, sem salto de layout. */
export default function Loading() {
  return (
    <div className="min-h-dvh bg-grain">
      <div className="sticky top-0 z-30 h-14 border-b border-white/5 bg-ink/90" />
      <main className="mx-auto max-w-3xl space-y-4 px-4 pb-32 pt-6" aria-busy="true" aria-label="Carregando o agendamento">
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-10 w-56" />
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[5.5rem]" />)}
        </div>
      </main>
    </div>
  );
}
