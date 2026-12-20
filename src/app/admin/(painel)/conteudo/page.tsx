import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBarbers } from "@/lib/admin/queries";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Collapsible } from "@/components/ui/collapsible";
import { mediaUrl } from "@/lib/storage";
import { AddGalleryForm, AddReviewForm, GalleryItemForm, ReviewItem } from "./forms";

export const metadata = { title: "Galeria e avaliações" };

export default async function ContentPage() {
  await requireStaff("content.manage");
  const sb = await createClient();
  const [barbers, { data: gallery }, { data: reviews }] = await Promise.all([
    listBarbers(),
    sb.from("gallery_images").select("*").order("display_order").order("created_at"),
    sb.from("reviews").select("*").order("created_at", { ascending: false }),
  ]);
  const pros = barbers.map((b) => ({ id: b.id, name: b.name }));
  const published = (gallery ?? []).filter((g) => g.published).length;
  return (
    <>
      <PageHeader title="Galeria e avaliações" description="Fotos ficam no Supabase Storage (pasta gallery/). Seções vazias ficam ocultas no site." />
      <h2 className="mb-3 font-display text-2xl uppercase tracking-wide">Galeria <span className="text-base text-smoke">· {published} publicada(s) de {gallery?.length ?? 0}</span></h2>
      <Collapsible title="Enviar fotos" className="mb-4" defaultOpen={!gallery?.length}><AddGalleryForm barbers={pros} /></Collapsible>
      {!gallery?.length ? <EmptyState title="Galeria vazia" text="Envie fotos reais dos cortes para aparecerem no site." /> : (
        <div className="mb-10 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {gallery.map((g, i) => <GalleryItemForm key={g.id} barbers={pros} first={i === 0} last={i === gallery.length - 1}
            g={{ id: g.id, url: mediaUrl(g.image_path)!, caption: g.caption, description: g.description ?? null, barber_id: g.barber_id, published: g.published }} />)}
        </div>
      )}
      <h2 className="mb-3 font-display text-2xl uppercase tracking-wide">Avaliações</h2>
      <Card className="mb-5"><h3 className="mb-3 font-semibold">Adicionar avaliação real</h3><AddReviewForm /></Card>
      {!reviews?.length ? <EmptyState title="Nenhuma avaliação cadastrada" text="Sem avaliações, o site mostra apenas o link do Google (se configurado)." /> : (
        <ul className="grid gap-3 md:grid-cols-2">{reviews.map((r) => <ReviewItem key={r.id} r={r} />)}</ul>
      )}
    </>
  );
}
