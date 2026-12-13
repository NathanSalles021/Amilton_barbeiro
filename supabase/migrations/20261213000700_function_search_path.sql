-- Fixa o search_path das funções utilitárias (recomendação do Security Advisor do Supabase)
alter function public.shop_tz() set search_path = public;
alter function public.normalize_phone(text) set search_path = public;
alter function public.touch_updated_at() set search_path = public;
alter function public.fmt_local(timestamptz) set search_path = public;
alter function public.appointments_status_guard() set search_path = public;
