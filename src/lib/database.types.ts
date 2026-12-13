// Gerado a partir do projeto Supabase "Barbeiro" (generate_typescript_types). Não edite à mão:
// regenere com `npx supabase gen types typescript --project-id prurzhavleemvgwhppcl > src/lib/database.types.ts`.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_permissions: {
        Row: { permission: string; profile_id: string }
        Insert: { permission: string; profile_id: string }
        Update: { permission?: string; profile_id?: string }
        Relationships: [
          { foreignKeyName: "admin_permissions_profile_id_fkey"; columns: ["profile_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      appointments: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          barber_id: string
          blocked_until: string
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          coupon_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          customer_notes: string | null
          customer_user_id: string | null
          discount_cents: number
          ends_at: string
          hold_expires_at: string | null
          holds_slot: boolean
          id: string
          internal_notes: string | null
          original_price_cents: number | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          previous_appointment_id: string | null
          price_cents: number
          public_token: string
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          service_id: string
          source: Database["public"]["Enums"]["appointment_source"]
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          suggested_barber_id: string | null
          suggested_starts_at: string | null
          suggestion_message: string | null
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          barber_id: string
          blocked_until: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          coupon_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          customer_notes?: string | null
          customer_user_id?: string | null
          discount_cents?: number
          ends_at: string
          hold_expires_at?: string | null
          holds_slot?: boolean
          id?: string
          internal_notes?: string | null
          original_price_cents?: number | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          previous_appointment_id?: string | null
          price_cents: number
          public_token?: string
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          service_id: string
          source: Database["public"]["Enums"]["appointment_source"]
          starts_at: string
          status?: Database["public"]["Enums"]["appointment_status"]
          suggested_barber_id?: string | null
          suggested_starts_at?: string | null
          suggestion_message?: string | null
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["appointments"]["Insert"]>
        Relationships: [
          { foreignKeyName: "appointments_approved_by_fkey"; columns: ["approved_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_barber_id_fkey"; columns: ["barber_id"]; isOneToOne: false; referencedRelation: "barbers"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_cancelled_by_fkey"; columns: ["cancelled_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_coupon_id_fkey"; columns: ["coupon_id"]; isOneToOne: false; referencedRelation: "coupons"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_customer_id_fkey"; columns: ["customer_id"]; isOneToOne: false; referencedRelation: "customer_overview"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_customer_id_fkey"; columns: ["customer_id"]; isOneToOne: false; referencedRelation: "customers"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_previous_appointment_id_fkey"; columns: ["previous_appointment_id"]; isOneToOne: false; referencedRelation: "appointments"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_rejected_by_fkey"; columns: ["rejected_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_service_id_fkey"; columns: ["service_id"]; isOneToOne: false; referencedRelation: "services"; referencedColumns: ["id"] },
          { foreignKeyName: "appointments_suggested_barber_id_fkey"; columns: ["suggested_barber_id"]; isOneToOne: false; referencedRelation: "barbers"; referencedColumns: ["id"] },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity: string
          entity_id: string | null
          id: number
          new_data: Json | null
          old_data: Json | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: never
          new_data?: Json | null
          old_data?: Json | null
        }
        Update: Partial<Database["public"]["Tables"]["audit_log"]["Insert"]>
        Relationships: []
      }
      barber_services: {
        Row: { barber_id: string; service_id: string }
        Insert: { barber_id: string; service_id: string }
        Update: { barber_id?: string; service_id?: string }
        Relationships: [
          { foreignKeyName: "barber_services_barber_id_fkey"; columns: ["barber_id"]; isOneToOne: false; referencedRelation: "barbers"; referencedColumns: ["id"] },
          { foreignKeyName: "barber_services_service_id_fkey"; columns: ["service_id"]; isOneToOne: false; referencedRelation: "services"; referencedColumns: ["id"] },
        ]
      }
      barbers: {
        Row: {
          active: boolean
          bio: string | null
          created_at: string
          display_order: number
          id: string
          instagram_url: string | null
          name: string
          photo_path: string | null
          profile_id: string | null
          specialties: string[]
          updated_at: string
        }
        Insert: {
          active?: boolean
          bio?: string | null
          created_at?: string
          display_order?: number
          id?: string
          instagram_url?: string | null
          name: string
          photo_path?: string | null
          profile_id?: string | null
          specialties?: string[]
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["barbers"]["Insert"]>
        Relationships: [
          { foreignKeyName: "barbers_profile_id_fkey"; columns: ["profile_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      coupons: {
        Row: {
          active: boolean
          code: string
          created_at: string
          created_by: string | null
          description: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          id: string
          max_per_customer: number | null
          max_redemptions: number | null
          min_order_cents: number
          service_ids: string[] | null
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          discount_type: Database["public"]["Enums"]["discount_type"]
          discount_value: number
          id?: string
          max_per_customer?: number | null
          max_redemptions?: number | null
          min_order_cents?: number
          service_ids?: string[] | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: Partial<Database["public"]["Tables"]["coupons"]["Insert"]>
        Relationships: [
          { foreignKeyName: "coupons_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      customers: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string
          preferences: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone: string
          preferences?: string | null
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["customers"]["Insert"]>
        Relationships: []
      }
      gallery_images: {
        Row: {
          barber_id: string | null
          caption: string | null
          created_at: string
          display_order: number
          id: string
          image_path: string
          published: boolean
        }
        Insert: {
          barber_id?: string | null
          caption?: string | null
          created_at?: string
          display_order?: number
          id?: string
          image_path: string
          published?: boolean
        }
        Update: Partial<Database["public"]["Tables"]["gallery_images"]["Insert"]>
        Relationships: [
          { foreignKeyName: "gallery_images_barber_id_fkey"; columns: ["barber_id"]; isOneToOne: false; referencedRelation: "barbers"; referencedColumns: ["id"] },
        ]
      }
      notifications: {
        Row: {
          appointment_id: string | null
          attempts: number
          body: string
          channel: string
          created_at: string
          customer_id: string | null
          id: string
          last_error: string | null
          provider_message_id: string | null
          sent_at: string | null
          sent_by: string | null
          sent_via: string | null
          status: Database["public"]["Enums"]["notification_status"]
          to_phone: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        Insert: {
          appointment_id?: string | null
          attempts?: number
          body: string
          channel?: string
          created_at?: string
          customer_id?: string | null
          id?: string
          last_error?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          sent_by?: string | null
          sent_via?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          to_phone: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>
        Relationships: [
          { foreignKeyName: "notifications_appointment_id_fkey"; columns: ["appointment_id"]; isOneToOne: false; referencedRelation: "appointments"; referencedColumns: ["id"] },
          { foreignKeyName: "notifications_customer_id_fkey"; columns: ["customer_id"]; isOneToOne: false; referencedRelation: "customer_overview"; referencedColumns: ["id"] },
          { foreignKeyName: "notifications_customer_id_fkey"; columns: ["customer_id"]; isOneToOne: false; referencedRelation: "customers"; referencedColumns: ["id"] },
          { foreignKeyName: "notifications_sent_by_fkey"; columns: ["sent_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      payment_receipts: {
        Row: { id: string; mime_type: string | null; payment_id: string; storage_path: string; uploaded_at: string }
        Insert: { id?: string; mime_type?: string | null; payment_id: string; storage_path: string; uploaded_at?: string }
        Update: { id?: string; mime_type?: string | null; payment_id?: string; storage_path?: string; uploaded_at?: string }
        Relationships: [
          { foreignKeyName: "payment_receipts_payment_id_fkey"; columns: ["payment_id"]; isOneToOne: false; referencedRelation: "payments"; referencedColumns: ["id"] },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          appointment_id: string
          confirmed_by: string | null
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          paid_at: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        Insert: {
          amount_cents: number
          appointment_id: string
          confirmed_by?: string | null
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          paid_at?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["payments"]["Insert"]>
        Relationships: [
          { foreignKeyName: "payments_appointment_id_fkey"; columns: ["appointment_id"]; isOneToOne: true; referencedRelation: "appointments"; referencedColumns: ["id"] },
          { foreignKeyName: "payments_confirmed_by_fkey"; columns: ["confirmed_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          email: string | null
          full_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          email?: string | null
          full_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>
        Relationships: []
      }
      reviews: {
        Row: {
          author_name: string
          body: string
          created_at: string
          id: string
          published: boolean
          rating: number | null
          review_date: string | null
          source: string
          source_url: string | null
        }
        Insert: {
          author_name: string
          body: string
          created_at?: string
          id?: string
          published?: boolean
          rating?: number | null
          review_date?: string | null
          source: string
          source_url?: string | null
        }
        Update: Partial<Database["public"]["Tables"]["reviews"]["Insert"]>
        Relationships: []
      }
      schedule_blocks: {
        Row: {
          barber_id: string | null
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          kind: Database["public"]["Enums"]["block_kind"]
          reason: string | null
          starts_at: string
        }
        Insert: {
          barber_id?: string | null
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          kind: Database["public"]["Enums"]["block_kind"]
          reason?: string | null
          starts_at: string
        }
        Update: Partial<Database["public"]["Tables"]["schedule_blocks"]["Insert"]>
        Relationships: [
          { foreignKeyName: "schedule_blocks_barber_id_fkey"; columns: ["barber_id"]; isOneToOne: false; referencedRelation: "barbers"; referencedColumns: ["id"] },
          { foreignKeyName: "schedule_blocks_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      schedule_overrides: {
        Row: { barber_id: string; date: string; end_time: string; id: string; note: string | null; start_time: string }
        Insert: { barber_id: string; date: string; end_time: string; id?: string; note?: string | null; start_time: string }
        Update: { barber_id?: string; date?: string; end_time?: string; id?: string; note?: string | null; start_time?: string }
        Relationships: [
          { foreignKeyName: "schedule_overrides_barber_id_fkey"; columns: ["barber_id"]; isOneToOne: false; referencedRelation: "barbers"; referencedColumns: ["id"] },
        ]
      }
      services: {
        Row: {
          active: boolean
          buffer_minutes: number
          created_at: string
          description: string | null
          display_order: number
          duration_minutes: number
          id: string
          image_path: string | null
          name: string
          price_cents: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          buffer_minutes?: number
          created_at?: string
          description?: string | null
          display_order?: number
          duration_minutes: number
          id?: string
          image_path?: string | null
          name: string
          price_cents: number
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["services"]["Insert"]>
        Relationships: []
      }
      shop_settings: {
        Row: {
          about_image_path: string | null
          about_text: string | null
          accepted_payment_methods: Database["public"]["Enums"]["payment_method"][]
          address_line: string | null
          city: string | null
          customer_cancel_min_hours: number
          differentials: Json
          google_reviews_url: string | null
          headline: string | null
          hero_image_path: string | null
          history_text: string | null
          id: boolean
          instagram_url: string | null
          logo_path: string | null
          maps_embed_url: string | null
          maps_url: string | null
          max_advance_days: number
          max_pending_per_phone: number
          min_advance_minutes: number
          name: string
          opening_hours: Json
          pending_expire_hours: number
          pending_hold_minutes: number
          pix_instructions: string | null
          pix_key: string | null
          pix_key_type: string | null
          pix_receipt_upload_enabled: boolean
          pix_receiver_name: string | null
          reminder_hours_before: number
          seo_description: string | null
          slot_interval_minutes: number
          subheadline: string | null
          tagline: string | null
          updated_at: string
          whatsapp_phone: string | null
        }
        Insert: Partial<Database["public"]["Tables"]["shop_settings"]["Row"]>
        Update: Partial<Database["public"]["Tables"]["shop_settings"]["Row"]>
        Relationships: []
      }
      working_hours: {
        Row: { barber_id: string; end_time: string; id: string; start_time: string; weekday: number }
        Insert: { barber_id: string; end_time: string; id?: string; start_time: string; weekday: number }
        Update: { barber_id?: string; end_time?: string; id?: string; start_time?: string; weekday?: number }
        Relationships: [
          { foreignKeyName: "working_hours_barber_id_fkey"; columns: ["barber_id"]; isOneToOne: false; referencedRelation: "barbers"; referencedColumns: ["id"] },
        ]
      }
    }
    Views: {
      customer_overview: {
        Row: {
          created_at: string | null
          email: string | null
          id: string | null
          last_visit: string | null
          name: string | null
          next_visit: string | null
          no_shows: number | null
          notes: string | null
          phone: string | null
          preferences: string | null
          updated_at: string | null
          visits: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_suggestion: { Args: { p_token: string }; Returns: Json }
      approve_appointment: { Args: { p_barber?: string; p_id: string }; Returns: Json }
      can_act_on_appointment: { Args: { p_barber: string }; Returns: boolean }
      cancel_appointment: { Args: { p_id: string; p_reason?: string }; Returns: Json }
      cancel_booking_by_token: { Args: { p_token: string }; Returns: Json }
      check_availability: {
        Args: { p_barber: string; p_enforce_booking_window?: boolean; p_exclude?: string; p_service: string; p_start: string }
        Returns: string
      }
      compute_coupon: {
        Args: { p_code: string; p_exclude_appointment?: string; p_phone?: string; p_service: string }
        Returns: Json
      }
      create_manual_appointment: {
        Args: {
          p_barber: string
          p_customer_name: string
          p_customer_phone: string
          p_notes?: string
          p_payment_method: Database["public"]["Enums"]["payment_method"]
          p_service: string
          p_starts_at: string
        }
        Returns: Json
      }
      current_app_role: { Args: Record<PropertyKey, never>; Returns: Database["public"]["Enums"]["app_role"] }
      dashboard_stats: { Args: { p_barber?: string; p_from: string; p_to: string }; Returns: Json }
      enqueue_notification: {
        Args: { p_appt: string; p_type: Database["public"]["Enums"]["notification_type"] }
        Returns: undefined
      }
      enqueue_reminders: { Args: Record<PropertyKey, never>; Returns: number }
      fmt_local: { Args: { ts: string }; Returns: string }
      get_available_slots: {
        Args: { p_barber?: string; p_date: string; p_service: string }
        Returns: { barber_id: string; starts_at: string }[]
      }
      get_booking_by_token: { Args: { p_token: string }; Returns: Json }
      has_perm: { Args: { p: string }; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_notification_sent_manually: { Args: { p_id: string }; Returns: undefined }
      my_appointments: { Args: Record<PropertyKey, never>; Returns: Json }
      my_barber_id: { Args: Record<PropertyKey, never>; Returns: string }
      normalize_phone: { Args: { p: string }; Returns: string }
      preview_coupon: { Args: { p_code: string; p_service: string }; Returns: Json }
      register_pix_receipt: { Args: { p_mime: string; p_path: string; p_token: string }; Returns: undefined }
      reject_appointment: { Args: { p_id: string; p_reason?: string }; Returns: Json }
      release_expired_holds: { Args: Record<PropertyKey, never>; Returns: undefined }
      request_appointment: {
        Args: {
          p_barber: string
          p_coupon?: string
          p_name: string
          p_notes?: string
          p_payment_method: Database["public"]["Enums"]["payment_method"]
          p_phone: string
          p_previous_token?: string
          p_service: string
          p_starts_at: string
        }
        Returns: Json
      }
      require_perm: { Args: { p: string }; Returns: undefined }
      reschedule_appointment: { Args: { p_barber?: string; p_id: string; p_starts_at: string }; Returns: Json }
      set_admin_permissions: { Args: { p_perms: string[]; p_profile: string }; Returns: undefined }
      set_appointment_outcome: {
        Args: { p_id: string; p_status: Database["public"]["Enums"]["appointment_status"] }
        Returns: Json
      }
      set_barber_services: { Args: { p_barber: string; p_services: string[] }; Returns: undefined }
      set_payment_status: {
        Args: {
          p_amount_cents?: number
          p_method?: Database["public"]["Enums"]["payment_method"]
          p_notes?: string
          p_payment: string
          p_status: Database["public"]["Enums"]["payment_status"]
        }
        Returns: Json
      }
      set_service_barbers: { Args: { p_barbers: string[]; p_service: string }; Returns: undefined }
      set_working_hours: { Args: { p_barber: string; p_rows: Json }; Returns: undefined }
      shop_tz: { Args: Record<PropertyKey, never>; Returns: string }
      suggest_time: {
        Args: { p_barber?: string; p_id: string; p_message?: string; p_starts_at: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "owner" | "admin" | "barber"
      appointment_source: "public" | "admin"
      appointment_status: "pending" | "confirmed" | "rejected" | "cancelled" | "completed" | "no_show" | "expired"
      block_kind: "day_off" | "vacation" | "holiday" | "manual"
      discount_type: "percent" | "fixed"
      notification_status: "queued" | "sent" | "failed" | "skipped"
      notification_type: "request_received" | "approved" | "rejected" | "suggestion" | "rescheduled" | "cancelled" | "reminder"
      payment_method: "pix" | "cash" | "debit_card" | "credit_card" | "pix_in_person"
      payment_status: "pending" | "in_review" | "confirmed" | "rejected" | "cancelled"
    }
    CompositeTypes: { [_ in never]: never }
  }
}

type PublicSchema = Database["public"]
export type Tables<T extends keyof (PublicSchema["Tables"] & PublicSchema["Views"])> =
  (PublicSchema["Tables"] & PublicSchema["Views"])[T] extends { Row: infer R } ? R : never
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]
