export type AppRole = "owner" | "admin" | "barber";
export type AppointmentStatus =
  | "pending" | "confirmed" | "rejected" | "cancelled" | "completed" | "no_show" | "expired";
export type PaymentMethod = "pix" | "cash" | "debit_card" | "credit_card" | "pix_in_person";
export type PaymentStatus = "pending" | "in_review" | "confirmed" | "rejected" | "cancelled";
export type BlockKind = "day_off" | "vacation" | "holiday" | "manual";

export const PERMISSIONS = [
  "appointments.manage", "customers.manage", "barbers.manage", "services.manage",
  "schedule.manage", "finance.view", "finance.manage", "reports.view",
  "settings.manage", "content.manage", "coupons.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface ShopSettings {
  name: string;
  tagline: string | null;
  headline: string | null;
  subheadline: string | null;
  about_text: string | null;
  history_text: string | null;
  differentials: { title: string; text: string }[];
  address_line: string | null;
  city: string | null;
  maps_url: string | null;
  maps_embed_url: string | null;
  whatsapp_phone: string | null;
  instagram_url: string | null;
  google_reviews_url: string | null;
  opening_hours: { label: string; value: string }[];
  logo_path: string | null;
  hero_image_path: string | null;
  about_image_path: string | null;
  seo_description: string | null;
  pix_key: string | null;
  pix_key_type: string | null;
  pix_receiver_name: string | null;
  pix_instructions: string | null;
  pix_receipt_upload_enabled: boolean;
  accepted_payment_methods: PaymentMethod[];
  slot_interval_minutes: number;
  min_advance_minutes: number;
  max_advance_days: number;
  pending_hold_minutes: number;
  pending_expire_hours: number;
  max_pending_per_phone: number;
  customer_cancel_min_hours: number;
  reminder_hours_before: number;
  // Personalização da página inicial (migração 20261220001000_cms_site)
  hero_cta_label: string | null;
  hero_cta_href: string | null;
  hero_secondary_label: string | null;
  hero_secondary_href: string | null;
  cta_title: string | null;
  cta_text: string | null;
  cta_background_path: string | null;
  facebook_url: string | null;
  tiktok_url: string | null;
  external_links: { label: string; url: string }[];
  home_sections: Partial<Record<HomeSection, boolean>>;
}

/** Seções da página inicial que podem ser ocultadas pelo painel. */
export const HOME_SECTIONS = {
  faixa: "Faixa com nomes dos serviços",
  diferenciais: "Diferenciais",
  sobre: "Sobre a barbearia",
  equipe: "Profissionais",
  servicos: "Serviços e preços",
  numeros: "Números da barbearia",
  galeria: "Galeria",
  avaliacoes: "Avaliações",
  chamada: "Chamada final para agendar",
  contato: "Localização e contato",
} as const;
export type HomeSection = keyof typeof HOME_SECTIONS;

export interface Barber {
  id: string;
  profile_id: string | null;
  name: string;
  bio: string | null;
  photo_path: string | null;
  specialties: string[];
  instagram_url: string | null;
  active: boolean;
  display_order: number;
}

export interface Service {
  id: string;
  name: string;
  description: string | null;
  price_cents: number;
  duration_minutes: number;
  buffer_minutes: number;
  image_path: string | null;
  active: boolean;
  display_order: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  preferences: string | null;
  notes: string | null;
  created_at: string;
}

export interface Appointment {
  id: string;
  public_token: string;
  customer_id: string;
  barber_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  source: "public" | "admin";
  holds_slot: boolean;
  hold_expires_at: string | null;
  price_cents: number;
  original_price_cents: number | null;
  discount_cents: number;
  coupon_id: string | null;
  customer_user_id: string | null;
  payment_method: PaymentMethod;
  customer_notes: string | null;
  internal_notes: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  suggested_starts_at: string | null;
  suggested_barber_id: string | null;
  suggestion_message: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  appointment_id: string;
  method: PaymentMethod;
  amount_cents: number;
  status: PaymentStatus;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
}

export type ActionResult<T = unknown> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string };
