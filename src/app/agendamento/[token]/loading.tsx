import { Skeleton } from "@/components/ui/card";

export default function Loading() {
  return (
    <main className="mx-auto min-h-dvh max-w-lg space-y-4 bg-grain px-4 py-10" aria-busy="true" aria-label="Carregando o pedido">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-48" />
      <Skeleton className="h-72" />
    </main>
  );
}
