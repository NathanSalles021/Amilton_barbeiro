import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listBarbers } from "@/lib/admin/queries";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { mediaUrl } from "@/lib/storage";
import { AddGalleryForm, AddReviewForm, GalleryItemForm, ReviewItem } from "./forms";

export const metadata = { title: "Galeria e avaliações" };

export default async function ContentPage() {
  await requireStaff("content.manage");
  const sb = await createClient();
  const [barbers, { data: gallery }, { data: reviews }] = await Promise.all([
    listBarbers(),
    sb.from("gallery_images").select("*").order("display_order").order("created_at", { ascending: false }),
    sb.from("reviews").select("*").order("created_at", { ascending: false }),
  ]);
  return (
    <>
      <PageHeader title="Galeria e avaliações" description="Conteúdo exibido na landing page. Seções vazias ficam ocultas no site." />
      <Card className="mb-5"><h2 className="mb-3 font-semibold">Adicionar fotos de trabalhos</h2><AddGalleryForm barbers={barbers.map((b) => ({ id: b.id, name: b.name }))} /></Card>
      {!gallery?.length ? <EmptyState title="Galeria vazia" text="Envie fotos reais dos cortes para aparecerem no site." /> : (
        <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          {gallery.map((g) => <GalleryItemForm key={g.id} g={{ ...g, url: mediaUrl(g.image_path)! }} />)}
        </div>
      )}
      <Card className="mb-5"><h2 className="mb-3 font-semibold">Adicionar avaliação real</h2><AddReviewForm /></Card>
      {!reviews?.length ? <EmptyState title="Nenhuma avaliação cadastrada" text="Sem avaliações, o site mostra apenas o link do Google (se configurado)." /> : (
        <ul className="grid gap-3 md:grid-cols-2">{reviews.map((r) => <ReviewItem key={r.id} r={r} />)}</ul>
      )}
    </>
  );
}
