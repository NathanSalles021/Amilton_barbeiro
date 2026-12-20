import { createPublicClient } from "./supabase/public";
import type { Barber, Service, ShopSettings } from "./types";

export interface GalleryImage { id: string; image_path: string; caption: string | null; description: string | null; barber_id: string | null }
export interface Review {
  id: string; author_name: string; rating: number | null; body: string;
  source: string; source_url: string | null; review_date: string | null;
}
export interface PublicData {
  settings: ShopSettings;
  barbers: (Barber & { service_ids: string[] })[];
  services: Service[];
  gallery: GalleryImage[];
  reviews: Review[];
}

/** Dados da vitrine (somente o que é público pelas regras RLS). */
export async function getPublicData(): Promise<PublicData | null> {
  const sb = createPublicClient();
  if (!sb) return null;
  const [settings, barbers, services, links, gallery, reviews] = await Promise.all([
    sb.from("shop_settings").select("*").maybeSingle(),
    sb.from("barbers").select("*").eq("active", true).order("display_order").order("name"),
    sb.from("services").select("*").eq("active", true).order("display_order").order("name"),
    sb.from("barber_services").select("barber_id, service_id"),
    sb.from("gallery_images").select("id, image_path, caption, description, barber_id").eq("published", true).order("display_order").limit(24),
    sb.from("reviews").select("id, author_name, rating, body, source, source_url, review_date").eq("published", true)
      .order("review_date", { ascending: false, nullsFirst: false }).limit(12),
  ]);
  if (settings.error || !settings.data) {
    console.error("[public-data]", settings.error);
    return null;
  }
  const svcIds = new Set((services.data ?? []).map((s) => s.id));
  return {
    settings: settings.data as ShopSettings,
    barbers: (barbers.data ?? []).map((b) => ({
      ...(b as Barber),
      service_ids: (links.data ?? []).filter((l) => l.barber_id === b.id && svcIds.has(l.service_id)).map((l) => l.service_id),
    })),
    services: (services.data ?? []) as Service[],
    gallery: (gallery.data ?? []) as GalleryImage[],
    reviews: (reviews.data ?? []) as Review[],
  };
}
