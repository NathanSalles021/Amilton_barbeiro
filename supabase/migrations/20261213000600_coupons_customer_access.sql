-- =====================================================================
-- Cupons de desconto e acesso do cliente aos próprios dados
-- =====================================================================

-- ---------------------------------------------------------------------
-- Nova permissão administrativa: cupons
-- ---------------------------------------------------------------------
alter table public.admin_permissions drop constraint if exists admin_permissions_permission_check;
alter table public.admin_permissions add constraint admin_permissions_permission_check check (permission in (
  'appointments.manage', 'customers.manage', 'barbers.manage', 'services.manage',
  'schedule.manage', 'finance.view', 'finance.manage', 'reports.view',
  'settings.manage', 'content.manage', 'coupons.manage'
));

-- ---------------------------------------------------------------------
-- Cupons
-- ---------------------------------------------------------------------
create type public.discount_type as enum ('percent', 'fixed');

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Z0-9_-]{3,30}$'),
  description text,
  discount_type public.discount_type not null,
  discount_value int not null check (discount_value > 0),   -- percentual (1–100) ou centavos
  min_order_cents int not null default 0 check (min_order_cents >= 0),
  max_redemptions int check (max_redemptions is null or max_redemptions > 0),
  max_per_customer int check (max_per_customer is null or max_per_customer > 0),
  valid_from timestamptz,
  valid_until timestamptz,
  service_ids uuid[],                                        -- nulo = todos os serviços
  active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100),
  check (valid_until is null or valid_from is null or valid_until > valid_from)
);
create unique index coupons_code_key on public.coupons (upper(code));

create trigger coupons_touch before update on public.coupons
for each row execute function public.touch_updated_at();
create trigger coupons_audit after insert or update or delete on public.coupons
for each row execute function public.audit_row();

alter table public.appointments
  add column coupon_id uuid references public.coupons(id) on delete restrict,
  add column original_price_cents int check (original_price_cents is null or original_price_cents >= 0),
  add column discount_cents int not null default 0 check (discount_cents >= 0),
  add column customer_user_id uuid references auth.users(id) on delete set null;
create index on public.appointments (coupon_id) where coupon_id is not null;
create index on public.appointments (customer_user_id) where customer_user_id is not null;

-- Calcula o desconto de um cupom (sem gravar nada). Uso de cupom conta enquanto o
-- agendamento não for recusado, cancelado ou expirado.
create or replace function public.compute_coupon(
  p_code text, p_service uuid, p_phone text default null, p_exclude_appointment uuid default null
) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  c public.coupons;
  sv public.services;
  v_used int;
  v_used_customer int;
  v_discount int;
  v_phone text;
begin
  select * into c from public.coupons where upper(code) = upper(trim(coalesce(p_code, ''))) and active;
  if not found then raise exception 'COUPON_INVALID'; end if;
  if (c.valid_from is not null and now() < c.valid_from) or (c.valid_until is not null and now() > c.valid_until) then
    raise exception 'COUPON_EXPIRED';
  end if;
  select * into sv from public.services where id = p_service and active;
  if not found then raise exception 'SERVICE_UNAVAILABLE'; end if;
  if c.service_ids is not null and not (p_service = any (c.service_ids)) then raise exception 'COUPON_NOT_APPLICABLE'; end if;
  if sv.price_cents < c.min_order_cents then raise exception 'COUPON_NOT_APPLICABLE'; end if;

  if c.max_redemptions is not null then
    select count(*) into v_used from public.appointments a
     where a.coupon_id = c.id and a.status not in ('rejected','cancelled','expired')
       and (p_exclude_appointment is null or a.id <> p_exclude_appointment);
    if v_used >= c.max_redemptions then raise exception 'COUPON_LIMIT'; end if;
  end if;
  if c.max_per_customer is not null and p_phone is not null then
    v_phone := public.normalize_phone(p_phone);
    select count(*) into v_used_customer from public.appointments a join public.customers cu on cu.id = a.customer_id
     where a.coupon_id = c.id and cu.phone = v_phone and a.status not in ('rejected','cancelled','expired')
       and (p_exclude_appointment is null or a.id <> p_exclude_appointment);
    if v_used_customer >= c.max_per_customer then raise exception 'COUPON_LIMIT'; end if;
  end if;

  v_discount := case c.discount_type
    when 'percent' then round(sv.price_cents * c.discount_value / 100.0)::int
    else least(c.discount_value, sv.price_cents) end;

  return jsonb_build_object(
    'coupon_id', c.id, 'code', upper(c.code), 'description', c.description,
    'original_cents', sv.price_cents, 'discount_cents', v_discount, 'final_cents', sv.price_cents - v_discount);
end $$;

-- Pré-visualização pública do cupom no site
create or replace function public.preview_coupon(p_code text, p_service uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.compute_coupon(p_code, p_service, null, null) - 'coupon_id'
$$;

-- ---------------------------------------------------------------------
-- request_appointment: agora aceita cupom e registra o usuário cliente logado
-- ---------------------------------------------------------------------
drop function if exists public.request_appointment(uuid, uuid, timestamptz, text, text, public.payment_method, text, uuid);

create or replace function public.request_appointment(
  p_service uuid,
  p_barber uuid,
  p_starts_at timestamptz,
  p_name text,
  p_phone text,
  p_payment_method public.payment_method,
  p_notes text default null,
  p_previous_token uuid default null,
  p_coupon text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s record;
  sv record;
  v_phone text;
  v_name text := trim(coalesce(p_name, ''));
  v_barber uuid := p_barber;
  v_customer uuid;
  v_appt public.appointments;
  v_reason text;
  v_prev uuid;
  v_coupon jsonb;
  v_final int;
begin
  perform public.release_expired_holds();
  select * into s from public.shop_settings where id;

  if length(v_name) < 2 or length(v_name) > 100 then raise exception 'INVALID_NAME'; end if;
  v_phone := public.normalize_phone(p_phone);
  if p_notes is not null and length(p_notes) > 500 then raise exception 'NOTES_TOO_LONG'; end if;
  if not (p_payment_method = any (s.accepted_payment_methods)) then raise exception 'PAYMENT_METHOD_NOT_ACCEPTED'; end if;
  if p_payment_method = 'pix' and s.pix_key is null then raise exception 'PAYMENT_METHOD_NOT_ACCEPTED'; end if;

  select * into sv from public.services where id = p_service and active;
  if not found then raise exception 'SERVICE_UNAVAILABLE'; end if;

  if (select count(*) from public.appointments a join public.customers c on c.id = a.customer_id
       where c.phone = v_phone and a.status = 'pending') >= s.max_pending_per_phone then
    raise exception 'TOO_MANY_PENDING';
  end if;

  -- Cupom: trava o cupom para que o limite de usos valha também sob concorrência
  v_final := sv.price_cents;
  if nullif(trim(coalesce(p_coupon, '')), '') is not null then
    perform 1 from public.coupons where upper(code) = upper(trim(p_coupon)) for update;
    v_coupon := public.compute_coupon(p_coupon, p_service, v_phone, null);
    v_final := (v_coupon->>'final_cents')::int;
  end if;

  if v_barber is null then
    select b.id into v_barber
      from public.barbers b
      join public.barber_services bs on bs.barber_id = b.id and bs.service_id = p_service
     where b.active and public.check_availability(b.id, p_service, p_starts_at, null, true) is null
     order by (select count(*) from public.appointments a
                where a.barber_id = b.id and a.holds_slot
                  and (a.starts_at at time zone public.shop_tz())::date = (p_starts_at at time zone public.shop_tz())::date),
              b.display_order, b.id
     limit 1;
    if v_barber is null then raise exception 'SLOT_UNAVAILABLE'; end if;
  end if;

  perform pg_advisory_xact_lock(hashtext('barber:' || v_barber::text));

  v_reason := public.check_availability(v_barber, p_service, p_starts_at, null, true);
  if v_reason is not null then raise exception 'SLOT_UNAVAILABLE' using detail = v_reason; end if;

  insert into public.customers(name, phone) values (v_name, v_phone)
  on conflict (phone) do update set name = excluded.name
  returning id into v_customer;

  if p_previous_token is not null then
    select id into v_prev from public.appointments where public_token = p_previous_token and customer_id = v_customer;
  end if;

  begin
    insert into public.appointments(
      customer_id, barber_id, service_id, starts_at, ends_at, blocked_until,
      status, source, holds_slot, hold_expires_at, price_cents, original_price_cents, discount_cents, coupon_id,
      payment_method, customer_notes, previous_appointment_id, customer_user_id)
    values (
      v_customer, v_barber, p_service, p_starts_at,
      p_starts_at + make_interval(mins => sv.duration_minutes),
      p_starts_at + make_interval(mins => sv.duration_minutes + sv.buffer_minutes),
      'pending', 'public', s.pending_hold_minutes > 0,
      case when s.pending_hold_minutes > 0 then now() + make_interval(mins => s.pending_hold_minutes) end,
      v_final, sv.price_cents, sv.price_cents - v_final, (v_coupon->>'coupon_id')::uuid,
      p_payment_method, nullif(trim(p_notes), ''), v_prev, auth.uid())
    returning * into v_appt;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE';
  end;

  insert into public.payments(appointment_id, method, amount_cents, status)
  values (v_appt.id, p_payment_method, v_final, 'pending');

  perform public.enqueue_notification(v_appt.id, 'request_received');

  return jsonb_build_object('token', v_appt.public_token, 'status', v_appt.status);
end $$;

-- Página do cliente pelo token: inclui desconto
create or replace function public.get_booking_by_token(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.release_expired_holds();
  select jsonb_build_object(
    'status', a.status,
    'starts_at', a.starts_at,
    'ends_at', a.ends_at,
    'service_id', a.service_id,
    'service_name', sv.name,
    'price_cents', a.price_cents,
    'original_price_cents', a.original_price_cents,
    'discount_cents', a.discount_cents,
    'coupon_code', cp.code,
    'barber_id', a.barber_id,
    'barber_name', b.name,
    'customer_name', c.name,
    'customer_phone', c.phone,
    'payment_method', a.payment_method,
    'payment_status', p.status,
    'has_receipt', exists (select 1 from public.payment_receipts pr where pr.payment_id = p.id),
    'rejection_reason', a.rejection_reason,
    'cancellation_reason', a.cancellation_reason,
    'suggested_starts_at', a.suggested_starts_at,
    'suggested_barber_name', sb.name,
    'suggestion_message', a.suggestion_message,
    'hold_expires_at', a.hold_expires_at,
    'can_cancel', a.status in ('pending','confirmed')
                  and a.starts_at > now() + make_interval(hours => st.customer_cancel_min_hours),
    'created_at', a.created_at)
  into r
  from public.appointments a
  join public.services sv on sv.id = a.service_id
  join public.barbers b on b.id = a.barber_id
  join public.customers c on c.id = a.customer_id
  left join public.payments p on p.appointment_id = a.id
  left join public.barbers sb on sb.id = a.suggested_barber_id
  left join public.coupons cp on cp.id = a.coupon_id
  cross join public.shop_settings st
  where a.public_token = p_token;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- RLS: cupons (somente equipe) e acesso do cliente logado
-- ---------------------------------------------------------------------
alter table public.coupons enable row level security;
create policy coupons_staff_read on public.coupons for select
  using (public.has_perm('coupons.manage') or public.has_perm('finance.view') or public.has_perm('appointments.manage'));
create policy coupons_write on public.coupons for all
  using (public.has_perm('coupons.manage')) with check (public.has_perm('coupons.manage'));

-- Cliente logado: lê somente os próprios agendamentos, por uma função que devolve
-- apenas campos seguros (sem observações internas da equipe).
create or replace function public.my_appointments() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'token', a.public_token,
    'status', a.status,
    'starts_at', a.starts_at,
    'ends_at', a.ends_at,
    'service_name', sv.name,
    'barber_name', b.name,
    'price_cents', a.price_cents,
    'discount_cents', a.discount_cents,
    'payment_method', a.payment_method,
    'payment_status', p.status,
    'created_at', a.created_at) order by a.starts_at desc), '[]'::jsonb)
  from public.appointments a
  join public.services sv on sv.id = a.service_id
  join public.barbers b on b.id = a.barber_id
  left join public.payments p on p.appointment_id = a.id
  where auth.uid() is not null and a.customer_user_id = auth.uid()
$$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on public.coupons from anon';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Privilégios das funções novas/alteradas
-- ---------------------------------------------------------------------
revoke execute on function public.compute_coupon(text, uuid, text, uuid) from public;
revoke execute on function public.preview_coupon(text, uuid) from public;
revoke execute on function public.request_appointment(uuid, uuid, timestamptz, text, text, public.payment_method, text, uuid, text) from public;
revoke execute on function public.get_booking_by_token(uuid) from public;
revoke execute on function public.my_appointments() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function public.compute_coupon(text, uuid, text, uuid) from anon, authenticated';
    execute 'grant execute on function public.preview_coupon(text, uuid) to anon, authenticated';
    execute 'grant execute on function public.request_appointment(uuid, uuid, timestamptz, text, text, public.payment_method, text, uuid, text) to anon, authenticated';
    execute 'grant execute on function public.get_booking_by_token(uuid) to anon, authenticated';
    execute 'revoke execute on function public.my_appointments() from anon';
    execute 'grant execute on function public.my_appointments() to authenticated';
    execute 'grant execute on function public.compute_coupon(text, uuid, text, uuid), public.preview_coupon(text, uuid) to service_role';
  end if;
end $$;
