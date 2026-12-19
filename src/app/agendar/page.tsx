import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getPublicData } from "@/lib/public-data";
import { createPublicClient } from "@/lib/supabase/public";
import { SetupNotice } from "@/components/site/setup-notice";
import { mediaUrl } from "@/lib/storage";
import { BookingWizard } from "./wizard";

export const metadata: Metadata = { title: "Agendar horário", description: "Escolha serviço, profissional e horário na Barbearia dos Mano." };
export const dynamic = "force-dynamic";

export default async function AgendarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const data = await getPublicData();
  if (!data) return <SetupNotice />;
  const { settings, services, barbers } = data;

  // Novo pedido após recusa/expiração: reaproveita dados do pedido anterior
  let previous: { token: string; name: string; phone: string; serviceId: string; barberId: string } | null = null;
  if (sp.refazer && /^[0-9a-f-]{36}$/i.test(sp.refazer)) {
    const sb = createPublicClient();
    const { data: b } = await sb!.rpc("get_booking_by_token", { p_token: sp.refazer });
    if (b) previous = { token: sp.refazer, name: b.customer_name, phone: String(b.customer_phone).replace(/^55/, ""), serviceId: b.service_id, barberId: b.barber_id };
  }

  const pixEnabled = Boolean(settings.pix_key);
  const methods = settings.accepted_payment_methods.filter((m) => m !== "pix" || pixEnabled);

  return (
    <div className="min-h-dvh bg-grain">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-ink/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
          <Link href="/" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-white/5" aria-label="Voltar ao site"><ArrowLeft className="size-5" /></Link>
          <p className="min-w-0 truncate font-display text-xl tracking-wider"><span className="text-gold-gradient">Agendar</span> · {settings.name}</p>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-32 pt-6">
        {services.length === 0 || barbers.length === 0 ? (
          <p className="rounded-xl border border-steel p-6 text-center text-smoke">A agenda online ainda não está disponível. Fale com a barbearia pelo WhatsApp.</p>
        ) : (
          <BookingWizard
            services={services.map((s) => ({ ...s, image_url: mediaUrl(s.image_path) }))}
            barbers={barbers.map((b) => ({ id: b.id, name: b.name, photo_url: mediaUrl(b.photo_path), specialties: b.specialties, service_ids: b.service_ids }))}
            maxAdvanceDays={settings.max_advance_days}
            methods={methods}
            pix={pixEnabled ? { key: settings.pix_key!, receiver: settings.pix_receiver_name, instructions: settings.pix_instructions } : null}
            holdMinutes={settings.pending_hold_minutes}
            initialServiceId={sp.servico ?? previous?.serviceId}
            initialBarberId={sp.profissional ?? previous?.barberId}
            previous={previous}
          />
        )}
      </main>
    </div>
  );
}
