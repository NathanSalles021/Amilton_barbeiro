-- =====================================================================
-- Barbearia dos Mano — esquema principal
-- Fuso horário de negócio: America/Sao_Paulo
-- Valores monetários em centavos (integer)
-- =====================================================================

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.app_role as enum ('owner', 'admin', 'barber');

create type public.appointment_status as enum (
  'pending',    -- PENDENTE DE APROVAÇÃO
  'confirmed',  -- CONFIRMADO
  'rejected',   -- RECUSADO
  'cancelled',  -- CANCELADO
  'completed',  -- CONCLUÍDO
  'no_show',    -- NÃO COMPARECEU
  'expired'     -- EXPIRADO (solicitação não analisada a tempo)
);

create type public.appointment_source as enum ('public', 'admin');

create type public.payment_method as enum (
  'pix',            -- PIX antecipado (chave da barbearia)
  'cash',           -- dinheiro na barbearia
  'debit_card',     -- cartão de débito na barbearia
  'credit_card',    -- cartão de crédito na barbearia
  'pix_in_person'   -- PIX presencial
);

create type public.payment_status as enum (
  'pending', 'in_review', 'confirmed', 'rejected', 'cancelled'
);

create type public.block_kind as enum ('day_off', 'vacation', 'holiday', 'manual');

create type public.notification_type as enum (
  'request_received', 'approved', 'rejected', 'suggestion',
  'rescheduled', 'cancelled', 'reminder'
);

create type public.notification_status as enum ('queued', 'sent', 'failed', 'skipped');

-- ---------------------------------------------------------------------
-- Configurações da barbearia (linha única)
-- ---------------------------------------------------------------------
create table public.shop_settings (
  id boolean primary key default true check (id),
  name text not null default 'Barbearia dos Mano',
  tagline text,
  headline text,
  subheadline text,
  about_text text,
  history_text text,
  differentials jsonb not null default '[]'::jsonb,       -- [{title, text}]
  address_line text,
  city text,
  maps_url text,
  maps_embed_url text,
  whatsapp_phone text,                                     -- somente dígitos, com DDI 55
  instagram_url text,
  google_reviews_url text,
  opening_hours jsonb not null default '[]'::jsonb,       -- [{label, value}] para exibição
  logo_path text,
  hero_image_path text,
  about_image_path text,
  seo_description text,
  -- PIX
  pix_key text,
  pix_key_type text check (pix_key_type in ('cpf','cnpj','email','phone','random')),
  pix_receiver_name text,
  pix_instructions text,
  pix_receipt_upload_enabled boolean not null default true,
  accepted_payment_methods public.payment_method[] not null
    default array['pix','cash','debit_card','credit_card','pix_in_person']::public.payment_method[],
  -- Regras de agenda
  slot_interval_minutes int not null default 30 check (slot_interval_minutes between 5 and 120),
  min_advance_minutes int not null default 60 check (min_advance_minutes >= 0),
  max_advance_days int not null default 30 check (max_advance_days between 1 and 365),
  pending_hold_minutes int not null default 120 check (pending_hold_minutes >= 0),  -- 0 = não retém horário
  pending_expire_hours int not null default 24 check (pending_expire_hours >= 0),  -- 0 = só expira quando o horário passa
  max_pending_per_phone int not null default 2 check (max_pending_per_phone >= 1),
  customer_cancel_min_hours int not null default 2 check (customer_cancel_min_hours >= 0),
  reminder_hours_before int not null default 24 check (reminder_hours_before >= 0),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Usuários administrativos
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  role public.app_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Permissões granulares para o papel "admin" (o proprietário tem todas)
create table public.admin_permissions (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  permission text not null check (permission in (
    'appointments.manage', 'customers.manage', 'barbers.manage', 'services.manage',
    'schedule.manage', 'finance.view', 'finance.manage', 'reports.view',
    'settings.manage', 'content.manage'
  )),
  primary key (profile_id, permission)
);

-- ---------------------------------------------------------------------
-- Profissionais e serviços
-- ---------------------------------------------------------------------
create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  name text not null check (length(trim(name)) between 2 and 80),
  bio text,
  photo_path text,
  specialties text[] not null default '{}',
  instagram_url text,
  active boolean not null default true,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 80),
  description text,
  price_cents int not null check (price_cents >= 0),
  duration_minutes int not null check (duration_minutes between 5 and 480),
  buffer_minutes int not null default 0 check (buffer_minutes between 0 and 120),
  image_path text,
  active boolean not null default true,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.barber_services (
  barber_id uuid not null references public.barbers(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  primary key (barber_id, service_id)
);

-- Expediente semanal por profissional (várias faixas por dia = intervalos)
create table public.working_hours (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references public.barbers(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),  -- 0 = domingo
  start_time time not null,
  end_time time not null,
  check (end_time > start_time),
  exclude using gist (barber_id with =, weekday with =,
    tsrange('2000-01-01'::date + start_time, '2000-01-01'::date + end_time) with &&)
);

-- Horários excepcionais: numa data, substituem o expediente semanal do profissional
create table public.schedule_overrides (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references public.barbers(id) on delete cascade,
  date date not null,
  start_time time not null,
  end_time time not null,
  note text,
  check (end_time > start_time),
  exclude using gist (barber_id with =, date with =,
    tsrange('2000-01-01'::date + start_time, '2000-01-01'::date + end_time) with &&)
);

-- Folgas, férias, feriados e bloqueios. barber_id nulo = vale para toda a barbearia.
create table public.schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid references public.barbers(id) on delete cascade,
  kind public.block_kind not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index on public.schedule_blocks using gist (tstzrange(starts_at, ends_at));

-- ---------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 100),
  phone text not null unique check (phone ~ '^[0-9]{12,13}$'),
  email text,
  preferences text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Agendamentos
-- ---------------------------------------------------------------------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  public_token uuid not null unique default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  barber_id uuid not null references public.barbers(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  blocked_until timestamptz not null,           -- ends_at + intervalo do serviço
  status public.appointment_status not null default 'pending',
  source public.appointment_source not null,
  holds_slot boolean not null default false,    -- ocupa o horário na agenda
  hold_expires_at timestamptz,
  price_cents int not null check (price_cents >= 0),
  payment_method public.payment_method not null,
  customer_notes text,
  internal_notes text,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  rejected_by uuid references public.profiles(id) on delete set null,
  rejected_at timestamptz,
  rejection_reason text,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancelled_at timestamptz,
  cancellation_reason text,
  suggested_starts_at timestamptz,
  suggested_barber_id uuid references public.barbers(id) on delete set null,
  suggestion_message text,
  previous_appointment_id uuid references public.appointments(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (blocked_until >= ends_at),
  -- Garantia final no banco: nunca dois atendimentos ocupando o mesmo horário do mesmo profissional
  constraint appointments_no_overlap exclude using gist (
    barber_id with =,
    tstzrange(starts_at, blocked_until, '[)') with &&
  ) where (holds_slot)
);
create index on public.appointments (status, starts_at);
create index on public.appointments (barber_id, starts_at);
create index on public.appointments (customer_id, starts_at desc);

-- ---------------------------------------------------------------------
-- Pagamentos e comprovantes
-- ---------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments(id) on delete cascade,
  method public.payment_method not null,
  amount_cents int not null check (amount_cents >= 0),
  status public.payment_status not null default 'pending',
  paid_at timestamptz,                       -- preenchido somente quando confirmado
  confirmed_by uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'confirmed') = (paid_at is not null))
);
create index on public.payments (status, paid_at);

create table public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  storage_path text not null,
  mime_type text,
  uploaded_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Conteúdo da landing page
-- ---------------------------------------------------------------------
create table public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  image_path text not null,
  caption text,
  barber_id uuid references public.barbers(id) on delete set null,
  display_order int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

-- Avaliações reais, transcritas de fonte verificável (Google, Instagram etc.)
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  rating smallint check (rating between 1 and 5),
  body text not null,
  source text not null,          -- ex.: 'Google'
  source_url text,
  review_date date,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Notificações (fila) e auditoria
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid references public.appointments(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete cascade,
  type public.notification_type not null,
  channel text not null default 'whatsapp',
  to_phone text not null,
  body text not null,
  status public.notification_status not null default 'queued',
  attempts int not null default 0,
  last_error text,
  provider_message_id text,
  sent_via text,                 -- 'whatsapp_cloud_api' | 'manual'
  sent_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index on public.notifications (status, created_at);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_log (entity, entity_id);
create index on public.audit_log (created_at desc);
