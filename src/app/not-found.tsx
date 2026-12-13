import { ButtonLink } from "@/components/ui/button";
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center bg-grain">
      <div>
        <p className="font-display text-7xl text-gold-gradient">404</p>
        <p className="mt-2 text-smoke">Página não encontrada.</p>
        <ButtonLink href="/" className="mt-6">Voltar ao início</ButtonLink>
      </div>
    </main>
  );
}
