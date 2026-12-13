-- =====================================================================
-- Regras de negócio: permissões, disponibilidade, agendamento, aprovação,
-- pagamentos, notificações, relatórios e auditoria.
--
-- Erros de negócio são levantados com mensagens-código (ex.: SLOT_UNAVAILABLE)
-- que o frontend traduz para mensagens amigáveis.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------
create or replace function public.shop_tz() returns text
language sql immutable as $$ select 'America/Sao_Paulo'::text $$;

create or replace function public.normalize_phone(p text) returns text
language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
begin
  if length(d) in (10, 11) then d := '55' || d; end if;
  if d !~ '^55[0-9]{10,11}$' then
    raise exception 'INVALID_PHONE';
  end if;
  return d;
end $$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['shop_settings','profiles','barbers','services','customers','appointments','payments']
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Papéis e permissões
-- ---------------------------------------------------------------------
create or replace function public.current_app_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active)
$$;

create or replace function public.has_perm(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select case
       when pr.role = 'owner' then true
       when pr.role = 'admin' then exists (
         select 1 from public.admin_permissions ap where ap.profile_id = pr.id and ap.permission = p)
       else false end
     from public.profiles pr where pr.id = auth.uid() and pr.active),
    false)
$$;

create or replace function public.my_barber_id() returns uuid
language sql stable security definer set search_path = public as $$
  select b.id from public.barbers b
  join public.profiles pr on pr.id = b.profile_id
  where pr.id = auth.uid() and pr.active
$$;

create or replace function public.require_perm(p text) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_perm(p) then raise exception 'FORBIDDEN'; end if;
end $$;

-- Pode agir sobre o agendamento: gestor de agendamentos ou o próprio barbeiro
create or replace function public.can_act_on_appointment(p_barber uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_perm('appointments.manage')
      or (public.my_barber_id() is not null and public.my_barber_id() = p_barber)
$$;

-- ---------------------------------------------------------------------
-- Auditoria genérica
-- ---------------------------------------------------------------------
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_id text;
  v_old jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
begin
  v_id := coalesce(v_new->>'id', v_old->>'id',
                   v_new->>'profile_id', v_old->>'profile_id',
                   v_new->>'barber_id', v_old->>'barber_id');
  if tg_op = 'UPDATE' and v_old - 'updated_at' = v_new - 'updated_at' then
    return new;
  end if;
  insert into public.audit_log(actor_id, action, entity, entity_id, old_data, new_data)
  values (auth.uid(), lower(tg_op), tg_table_name, v_id, v_old, v_new);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['shop_settings','profiles','admin_permissions','barbers','services',
    'barber_services','working_hours','schedule_overrides','schedule_blocks','customers',
    'appointments','payments','payment_receipts','gallery_images','reviews']
  loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit_row()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Consistência de status: só pendente (com retenção), confirmado e concluído ocupam horário
-- ---------------------------------------------------------------------
create or replace function public.appointments_status_guard() returns trigger
language plpgsql as $$
begin
  if new.status in ('confirmed', 'completed') then
    new.holds_slot := true;
    new.hold_expires_at := null;
  elsif new.status <> 'pending' then
    new.holds_slot := false;
    new.hold_expires_at := null;
  end if;
  return new;
end $$;

create trigger appointments_status_guard before insert or update on public.appointments
for each row execute function public.appointments_status_guard();

-- ---------------------------------------------------------------------
-- Notificações: monta texto e enfileira (o envio é feito pelo backend Next.js)
-- ---------------------------------------------------------------------
create or replace function public.fmt_local(ts timestamptz) returns text
language sql stable as $$
  select to_char(ts at time zone public.shop_tz(), 'DD/MM/YYYY "às" HH24:MI')
$$;

create or replace function public.enqueue_notification(p_appt uuid, p_type public.notification_type)
returns void language plpgsql security definer set search_path = public as $$
declare
  a record;
  s record;
  v_body text;
  v_first text;
begin
  select ap.*, c.name as customer_name, c.phone, sv.name as service_name, b.name as barber_name
    into a
  from public.appointments ap
  join public.customers c on c.id = ap.customer_id
  join public.services sv on sv.id = ap.service_id
  join public.barbers b on b.id = ap.barber_id
  where ap.id = p_appt;
  if not found then return; end if;
  select * into s from public.shop_settings where id;
  v_first := split_part(trim(a.customer_name), ' ', 1);

  v_body := case p_type
    when 'request_received' then format(
      'Olá, %s! Recebemos sua solicitação de %s com %s para %s. Ela está AGUARDANDO APROVAÇÃO da %s. Avisaremos assim que for analisada.',
      v_first, a.service_name, a.barber_name, public.fmt_local(a.starts_at), coalesce(s.name, 'barbearia'))
    when 'approved' then format(
      'Olá, %s! Seu horário está CONFIRMADO: %s com %s em %s. Até lá!',
      v_first, a.service_name, a.barber_name, public.fmt_local(a.starts_at))
    when 'rejected' then format(
      'Olá, %s. Infelizmente não conseguimos atender sua solicitação para %s.%s Você pode escolher outro horário pelo nosso site.',
      v_first, public.fmt_local(a.starts_at),
      case when a.rejection_reason is not null then ' Motivo: ' || a.rejection_reason || '.' else '' end)
    when 'suggestion' then format(
      'Olá, %s. O horário solicitado não está disponível. Sugerimos %s.%s Acesse o link do seu agendamento para aceitar.',
      v_first, public.fmt_local(a.suggested_starts_at),
      case when a.suggestion_message is not null then ' ' || a.suggestion_message else '' end)
    when 'rescheduled' then format(
      'Olá, %s! Seu atendimento (%s) foi alterado para %s com %s.',
      v_first, a.service_name, public.fmt_local(a.starts_at), a.barber_name)
    when 'cancelled' then format(
      'Olá, %s. Seu atendimento de %s em %s foi cancelado.%s',
      v_first, a.service_name, public.fmt_local(a.starts_at),
      case when a.cancellation_reason is not null then ' Motivo: ' || a.cancellation_reason || '.' else '' end)
    when 'reminder' then format(
      'Lembrete: %s, seu atendimento de %s com %s é em %s.%s',
      v_first, a.service_name, a.barber_name, public.fmt_local(a.starts_at),
      case when s.address_line is not null then ' Endereço: ' || s.address_line || '.' else '' end)
  end;

  insert into public.notifications(appointment_id, customer_id, type, to_phone, body)
  values (a.id, a.customer_id, p_type, a.phone, v_body);
end $$;

-- ---------------------------------------------------------------------
-- Expiração / liberação de retenções
-- ---------------------------------------------------------------------
create or replace function public.release_expired_holds() returns void
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select * into s from public.shop_settings where id;

  -- Libera o horário retido de solicitações pendentes cuja retenção venceu
  update public.appointments set holds_slot = false
   where status = 'pending' and holds_slot and hold_expires_at is not null and hold_expires_at <= now();

  -- Expira solicitações cujo horário já passou ou que ultrapassaram o prazo de análise
  update public.appointments set status = 'expired'
   where status = 'pending'
     and (starts_at <= now()
          or (coalesce(s.pending_expire_hours, 0) > 0
              and created_at + make_interval(hours => s.pending_expire_hours) <= now()));

  update public.payments p set status = 'cancelled'
    from public.appointments a
   where a.id = p.appointment_id and a.status = 'expired' and p.status in ('pending', 'in_review');
end $$;

-- ---------------------------------------------------------------------
-- Disponibilidade
-- Retorna NULL quando disponível, ou um código de motivo.
-- ---------------------------------------------------------------------
create or replace function public.check_availability(
  p_barber uuid,
  p_service uuid,
  p_start timestamptz,
  p_exclude uuid default null,
  p_enforce_booking_window boolean default true
) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  s record;
  sv record;
  v_tz text := public.shop_tz();
  v_end timestamptz;
  v_block_end timestamptz;
  v_local_start timestamp;
  v_local_end timestamp;
  v_date date;
  v_has_override boolean;
begin
  select * into s from public.shop_settings where id;
  select * into sv from public.services where id = p_service and active;
  if not found then return 'SERVICE_UNAVAILABLE'; end if;

  if not exists (select 1 from public.barbers b where b.id = p_barber and b.active) then
    return 'BARBER_UNAVAILABLE';
  end if;
  if not exists (select 1 from public.barber_services bs where bs.barber_id = p_barber and bs.service_id = p_service) then
    return 'BARBER_DOES_NOT_OFFER_SERVICE';
  end if;

  v_end := p_start + make_interval(mins => sv.duration_minutes);
  v_block_end := v_end + make_interval(mins => sv.buffer_minutes);
  v_local_start := p_start at time zone v_tz;
  v_local_end := v_end at time zone v_tz;
  v_date := v_local_start::date;

  if p_start <= now() then return 'IN_THE_PAST'; end if;
  if p_enforce_booking_window then
    if p_start < now() + make_interval(mins => s.min_advance_minutes) then return 'TOO_SOON'; end if;
    if v_date > (now() at time zone v_tz)::date + s.max_advance_days then return 'TOO_FAR'; end if;
  end if;

  -- Expediente: horário excepcional da data substitui o semanal
  select exists (select 1 from public.schedule_overrides o where o.barber_id = p_barber and o.date = v_date)
    into v_has_override;

  if v_has_override then
    if not exists (
      select 1 from public.schedule_overrides o
       where o.barber_id = p_barber and o.date = v_date
         and v_local_start >= v_date + o.start_time
         and v_local_end <= v_date + o.end_time) then
      return 'OUTSIDE_WORKING_HOURS';
    end if;
  else
    if not exists (
      select 1 from public.working_hours w
       where w.barber_id = p_barber
         and w.weekday = extract(dow from v_date)::int
         and v_local_start >= v_date + w.start_time
         and v_local_end <= v_date + w.end_time) then
      return 'OUTSIDE_WORKING_HOURS';
    end if;
  end if;

  -- Folgas, férias, feriados, bloqueios (do profissional ou da barbearia toda)
  if exists (
    select 1 from public.schedule_blocks bl
     where (bl.barber_id = p_barber or bl.barber_id is null)
       and tstzrange(bl.starts_at, bl.ends_at, '[)') && tstzrange(p_start, v_end, '[)')) then
    return 'BLOCKED';
  end if;

  -- Conflito com outros atendimentos que ocupam horário
  if exists (
    select 1 from public.appointments a
     where a.barber_id = p_barber
       and a.holds_slot
       and (p_exclude is null or a.id <> p_exclude)
       and tstzrange(a.starts_at, a.blocked_until, '[)') && tstzrange(p_start, v_block_end, '[)')) then
    return 'SLOT_TAKEN';
  end if;

  return null;
end $$;

-- Horários disponíveis de um serviço numa data (opcionalmente de um profissional)
create or replace function public.get_available_slots(
  p_service uuid,
  p_date date,
  p_barber uuid default null
) returns table (barber_id uuid, starts_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  s record;
  sv record;
  v_tz text := public.shop_tz();
begin
  perform public.release_expired_holds();
  select * into s from public.shop_settings where id;
  select * into sv from public.services where id = p_service and active;
  if not found then return; end if;

  return query
  with eligible as (
    select b.id from public.barbers b
    join public.barber_services bs on bs.barber_id = b.id and bs.service_id = p_service
    where b.active and (p_barber is null or b.id = p_barber)
  ),
  windows as (
    select e.id as bid, o.start_time, o.end_time
      from eligible e join public.schedule_overrides o on o.barber_id = e.id and o.date = p_date
    union all
    select e.id, w.start_time, w.end_time
      from eligible e join public.working_hours w on w.barber_id = e.id
     where w.weekday = extract(dow from p_date)::int
       and not exists (select 1 from public.schedule_overrides o2 where o2.barber_id = e.id and o2.date = p_date)
  ),
  candidates as (
    select wd.bid,
           (gs at time zone v_tz) as st
      from windows wd,
           generate_series(
             p_date + wd.start_time,
             p_date + wd.end_time - make_interval(mins => sv.duration_minutes),
             make_interval(mins => s.slot_interval_minutes)) gs
  )
  select c.bid, c.st
    from candidates c
   where public.check_availability(c.bid, p_service, c.st, null, true) is null
   order by c.st, c.bid;
end $$;

-- ---------------------------------------------------------------------
-- Fluxo público: solicitar agendamento (sempre PENDENTE)
-- ---------------------------------------------------------------------
create or replace function public.request_appointment(
  p_service uuid,
  p_barber uuid,           -- nulo = qualquer profissional disponível
  p_starts_at timestamptz,
  p_name text,
  p_phone text,
  p_payment_method public.payment_method,
  p_notes text default null,
  p_previous_token uuid default null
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

  -- Limite de solicitações pendentes por telefone (anti-abuso)
  if (select count(*) from public.appointments a join public.customers c on c.id = a.customer_id
       where c.phone = v_phone and a.status = 'pending') >= s.max_pending_per_phone then
    raise exception 'TOO_MANY_PENDING';
  end if;

  -- "Qualquer profissional": escolhe o disponível com menos atendimentos no dia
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

  -- Serializa solicitações concorrentes do mesmo profissional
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
      status, source, holds_slot, hold_expires_at, price_cents, payment_method,
      customer_notes, previous_appointment_id)
    values (
      v_customer, v_barber, p_service, p_starts_at,
      p_starts_at + make_interval(mins => sv.duration_minutes),
      p_starts_at + make_interval(mins => sv.duration_minutes + sv.buffer_minutes),
      'pending', 'public', s.pending_hold_minutes > 0,
      case when s.pending_hold_minutes > 0 then now() + make_interval(mins => s.pending_hold_minutes) end,
      sv.price_cents, p_payment_method, nullif(trim(p_notes), ''), v_prev)
    returning * into v_appt;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE';
  end;

  insert into public.payments(appointment_id, method, amount_cents, status)
  values (v_appt.id, p_payment_method, sv.price_cents, 'pending');

  perform public.enqueue_notification(v_appt.id, 'request_received');

  return jsonb_build_object('token', v_appt.public_token, 'status', v_appt.status);
end $$;

-- Consulta do cliente pelo token secreto do agendamento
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
  cross join public.shop_settings st
  where a.public_token = p_token;
  return r;
end $$;

-- Cliente aceita o horário sugerido: o pedido muda de horário e CONTINUA pendente de aprovação
create or replace function public.accept_suggestion(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a public.appointments;
  s record;
  sv record;
  v_barber uuid;
  v_reason text;
begin
  perform public.release_expired_holds();
  select * into s from public.shop_settings where id;
  select * into a from public.appointments where public_token = p_token for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if a.status <> 'pending' or a.suggested_starts_at is null then raise exception 'INVALID_STATE'; end if;
  select * into sv from public.services where id = a.service_id;
  v_barber := coalesce(a.suggested_barber_id, a.barber_id);

  perform pg_advisory_xact_lock(hashtext('barber:' || v_barber::text));
  v_reason := public.check_availability(v_barber, a.service_id, a.suggested_starts_at, a.id, false);
  if v_reason is not null then raise exception 'SLOT_UNAVAILABLE' using detail = v_reason; end if;

  begin
    update public.appointments set
      barber_id = v_barber,
      starts_at = a.suggested_starts_at,
      ends_at = a.suggested_starts_at + make_interval(mins => sv.duration_minutes),
      blocked_until = a.suggested_starts_at + make_interval(mins => sv.duration_minutes + sv.buffer_minutes),
      holds_slot = s.pending_hold_minutes > 0,
      hold_expires_at = case when s.pending_hold_minutes > 0 then now() + make_interval(mins => s.pending_hold_minutes) end,
      suggested_starts_at = null, suggested_barber_id = null, suggestion_message = null
    where id = a.id;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE';
  end;
  return jsonb_build_object('status', 'pending');
end $$;

create or replace function public.cancel_booking_by_token(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.appointments; s record;
begin
  select * into s from public.shop_settings where id;
  select * into a from public.appointments where public_token = p_token for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if a.status not in ('pending','confirmed') then raise exception 'INVALID_STATE'; end if;
  if a.starts_at <= now() + make_interval(hours => s.customer_cancel_min_hours) then raise exception 'TOO_LATE_TO_CANCEL'; end if;
  update public.appointments set status = 'cancelled', cancelled_at = now(),
         cancellation_reason = 'Cancelado pelo cliente' where id = a.id;
  update public.payments set status = 'cancelled' where appointment_id = a.id and status in ('pending','in_review');
  return jsonb_build_object('status', 'cancelled');
end $$;

-- Registro do comprovante PIX (o upload do arquivo é feito pelo servidor Next.js)
create or replace function public.register_pix_receipt(p_token uuid, p_path text, p_mime text) returns void
language plpgsql security definer set search_path = public as $$
declare v_pay uuid; s record;
begin
  select * into s from public.shop_settings where id;
  if not s.pix_receipt_upload_enabled then raise exception 'FORBIDDEN'; end if;
  select p.id into v_pay from public.payments p join public.appointments a on a.id = p.appointment_id
   where a.public_token = p_token and a.payment_method = 'pix'
     and a.status in ('pending','confirmed') and p.status in ('pending','in_review','rejected');
  if v_pay is null then raise exception 'INVALID_STATE'; end if;
  if (select count(*) from public.payment_receipts where payment_id = v_pay) >= 3 then raise exception 'TOO_MANY_RECEIPTS'; end if;
  insert into public.payment_receipts(payment_id, storage_path, mime_type) values (v_pay, p_path, p_mime);
  update public.payments set status = 'in_review' where id = v_pay;
end $$;

-- ---------------------------------------------------------------------
-- Área administrativa: ações sobre agendamentos (transacionais)
-- ---------------------------------------------------------------------
create or replace function public.approve_appointment(p_id uuid, p_barber uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a public.appointments;
  sv record;
  v_barber uuid;
  v_reason text;
begin
  perform public.require_perm('appointments.manage');
  perform public.release_expired_holds();

  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if a.status <> 'pending' then raise exception 'INVALID_STATE' using detail = a.status::text; end if;

  v_barber := coalesce(p_barber, a.barber_id);
  select * into sv from public.services where id = a.service_id;

  -- Serializa aprovações concorrentes para o mesmo profissional e revalida a disponibilidade
  perform pg_advisory_xact_lock(hashtext('barber:' || v_barber::text));
  v_reason := public.check_availability(v_barber, a.service_id, a.starts_at, a.id, false);
  if v_reason is not null then raise exception 'SLOT_UNAVAILABLE' using detail = v_reason; end if;

  begin
    update public.appointments set
      status = 'confirmed',
      barber_id = v_barber,
      approved_by = auth.uid(),
      approved_at = now(),
      suggested_starts_at = null, suggested_barber_id = null, suggestion_message = null
    where id = a.id;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE';
  end;

  perform public.enqueue_notification(a.id, 'approved');
  return jsonb_build_object('status', 'confirmed');
end $$;

create or replace function public.reject_appointment(p_id uuid, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  perform public.require_perm('appointments.manage');
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if a.status <> 'pending' then raise exception 'INVALID_STATE'; end if;
  update public.appointments set status = 'rejected', rejected_by = auth.uid(), rejected_at = now(),
         rejection_reason = nullif(trim(p_reason), '') where id = a.id;
  update public.payments set status = 'cancelled' where appointment_id = a.id and status in ('pending','in_review');
  perform public.enqueue_notification(a.id, 'rejected');
  return jsonb_build_object('status', 'rejected');
end $$;

create or replace function public.suggest_time(p_id uuid, p_starts_at timestamptz, p_barber uuid default null, p_message text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.appointments; v_reason text; v_barber uuid;
begin
  perform public.require_perm('appointments.manage');
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if a.status <> 'pending' then raise exception 'INVALID_STATE'; end if;
  v_barber := coalesce(p_barber, a.barber_id);
  v_reason := public.check_availability(v_barber, a.service_id, p_starts_at, a.id, false);
  if v_reason is not null then raise exception 'SLOT_UNAVAILABLE' using detail = v_reason; end if;
  update public.appointments set suggested_starts_at = p_starts_at,
         suggested_barber_id = case when v_barber <> a.barber_id then v_barber end,
         suggestion_message = nullif(trim(p_message), '')
   where id = a.id;
  perform public.enqueue_notification(a.id, 'suggestion');
  return jsonb_build_object('status', 'pending');
end $$;

-- Reagendar / trocar profissional (pendente ou confirmado)
create or replace function public.reschedule_appointment(p_id uuid, p_starts_at timestamptz, p_barber uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.appointments; sv record; v_barber uuid; v_reason text;
begin
  perform public.require_perm('appointments.manage');
  perform public.release_expired_holds();
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if a.status not in ('pending','confirmed') then raise exception 'INVALID_STATE'; end if;
  v_barber := coalesce(p_barber, a.barber_id);
  select * into sv from public.services where id = a.service_id;

  perform pg_advisory_xact_lock(hashtext('barber:' || v_barber::text));
  v_reason := public.check_availability(v_barber, a.service_id, p_starts_at, a.id, false);
  if v_reason is not null then raise exception 'SLOT_UNAVAILABLE' using detail = v_reason; end if;

  begin
    update public.appointments set
      barber_id = v_barber,
      starts_at = p_starts_at,
      ends_at = p_starts_at + make_interval(mins => sv.duration_minutes),
      blocked_until = p_starts_at + make_interval(mins => sv.duration_minutes + sv.buffer_minutes)
    where id = a.id;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE';
  end;
  if a.status = 'confirmed' then perform public.enqueue_notification(a.id, 'rescheduled'); end if;
  return jsonb_build_object('status', a.status);
end $$;

create or replace function public.cancel_appointment(p_id uuid, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  perform public.require_perm('appointments.manage');
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if a.status not in ('pending','confirmed') then raise exception 'INVALID_STATE'; end if;
  update public.appointments set status = 'cancelled', cancelled_by = auth.uid(), cancelled_at = now(),
         cancellation_reason = nullif(trim(p_reason), '') where id = a.id;
  update public.payments set status = 'cancelled' where appointment_id = a.id and status in ('pending','in_review');
  perform public.enqueue_notification(a.id, 'cancelled');
  return jsonb_build_object('status', 'cancelled');
end $$;

-- Concluído / não compareceu (gestor ou o próprio barbeiro)
create or replace function public.set_appointment_outcome(p_id uuid, p_status public.appointment_status) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  if p_status not in ('completed','no_show') then raise exception 'INVALID_STATE'; end if;
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not public.can_act_on_appointment(a.barber_id) then raise exception 'FORBIDDEN'; end if;
  if a.status not in ('confirmed','completed','no_show') then raise exception 'INVALID_STATE'; end if;
  if a.starts_at > now() then raise exception 'NOT_STARTED_YET'; end if;
  update public.appointments set status = p_status where id = a.id;
  if p_status = 'no_show' then
    update public.payments set status = 'cancelled' where appointment_id = a.id and status in ('pending','in_review');
  end if;
  return jsonb_build_object('status', p_status);
end $$;

-- Agendamento manual pela equipe (já entra confirmado; não é um pedido público)
create or replace function public.create_manual_appointment(
  p_customer_name text, p_customer_phone text, p_service uuid, p_barber uuid,
  p_starts_at timestamptz, p_payment_method public.payment_method, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sv record; v_phone text; v_customer uuid; v_reason text; v_appt public.appointments;
begin
  perform public.require_perm('appointments.manage');
  perform public.release_expired_holds();
  v_phone := public.normalize_phone(p_customer_phone);
  if length(trim(coalesce(p_customer_name,''))) < 2 then raise exception 'INVALID_NAME'; end if;
  select * into sv from public.services where id = p_service and active;
  if not found then raise exception 'SERVICE_UNAVAILABLE'; end if;

  perform pg_advisory_xact_lock(hashtext('barber:' || p_barber::text));
  v_reason := public.check_availability(p_barber, p_service, p_starts_at, null, false);
  if v_reason is not null then raise exception 'SLOT_UNAVAILABLE' using detail = v_reason; end if;

  insert into public.customers(name, phone) values (trim(p_customer_name), v_phone)
  on conflict (phone) do update set name = public.customers.name
  returning id into v_customer;

  begin
    insert into public.appointments(customer_id, barber_id, service_id, starts_at, ends_at, blocked_until,
      status, source, price_cents, payment_method, internal_notes, created_by, approved_by, approved_at)
    values (v_customer, p_barber, p_service, p_starts_at,
      p_starts_at + make_interval(mins => sv.duration_minutes),
      p_starts_at + make_interval(mins => sv.duration_minutes + sv.buffer_minutes),
      'confirmed', 'admin', sv.price_cents, p_payment_method, nullif(trim(p_notes), ''),
      auth.uid(), auth.uid(), now())
    returning * into v_appt;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE';
  end;
  insert into public.payments(appointment_id, method, amount_cents) values (v_appt.id, p_payment_method, sv.price_cents);
  perform public.enqueue_notification(v_appt.id, 'approved');
  return jsonb_build_object('id', v_appt.id, 'status', v_appt.status);
end $$;

-- ---------------------------------------------------------------------
-- Pagamentos (confirmação sempre manual)
-- ---------------------------------------------------------------------
create or replace function public.set_payment_status(
  p_payment uuid, p_status public.payment_status,
  p_method public.payment_method default null, p_amount_cents int default null, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.payments; a public.appointments;
begin
  perform public.require_perm('finance.manage');
  select * into p from public.payments where id = p_payment for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into a from public.appointments where id = p.appointment_id;
  if p_status = 'confirmed' and a.status not in ('confirmed','completed') then
    raise exception 'INVALID_STATE' using detail = 'appointment_not_confirmed';
  end if;
  if p_amount_cents is not null and p_amount_cents < 0 then raise exception 'INVALID_AMOUNT'; end if;
  update public.payments set
    status = p_status,
    method = coalesce(p_method, method),
    amount_cents = coalesce(p_amount_cents, amount_cents),
    notes = coalesce(nullif(trim(p_notes), ''), notes),
    paid_at = case when p_status = 'confirmed' then coalesce(paid_at, now()) else null end,
    confirmed_by = case when p_status = 'confirmed' then auth.uid() else null end
  where id = p.id;
  return jsonb_build_object('status', p_status);
end $$;

-- ---------------------------------------------------------------------
-- Notificações: lembretes
-- ---------------------------------------------------------------------
create or replace function public.enqueue_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare s record; r record; n int := 0;
begin
  select * into s from public.shop_settings where id;
  if s.reminder_hours_before = 0 then return 0; end if;
  for r in
    select a.id from public.appointments a
     where a.status = 'confirmed'
       and a.starts_at > now()
       and a.starts_at <= now() + make_interval(hours => s.reminder_hours_before)
       and not exists (select 1 from public.notifications nt where nt.appointment_id = a.id and nt.type = 'reminder')
  loop
    perform public.enqueue_notification(r.id, 'reminder');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Marca notificação como enviada manualmente (pelo link do WhatsApp)
create or replace function public.mark_notification_sent_manually(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'FORBIDDEN'; end if;
  if not (public.has_perm('appointments.manage') or exists (
      select 1 from public.notifications n join public.appointments a on a.id = n.appointment_id
       where n.id = p_id and a.barber_id = public.my_barber_id())) then
    raise exception 'FORBIDDEN';
  end if;
  update public.notifications set status = 'sent', sent_via = 'manual', sent_by = auth.uid(), sent_at = now()
   where id = p_id and status in ('queued','failed');
end $$;

-- ---------------------------------------------------------------------
-- Relatórios e dashboard
-- Receita = apenas pagamentos CONFIRMADOS (paid_at), nunca pendentes.
-- ---------------------------------------------------------------------
create or replace function public.dashboard_stats(p_from date, p_to date, p_barber uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_tz text := public.shop_tz();
  v_barber uuid := p_barber;
  v_fin boolean := public.has_perm('finance.view');
  v_from timestamptz := (p_from::timestamp) at time zone v_tz;
  v_to timestamptz := ((p_to + 1)::timestamp) at time zone v_tz;
  v_today date := (now() at time zone v_tz)::date;
  r jsonb;
begin
  if not public.is_staff() then raise exception 'FORBIDDEN'; end if;
  if not public.has_perm('reports.view') then
    v_barber := public.my_barber_id();   -- barbeiro: somente os próprios números
    if v_barber is null then raise exception 'FORBIDDEN'; end if;
    v_fin := false;
  end if;

  with ap as (
    select a.* from public.appointments a
     where a.starts_at >= v_from and a.starts_at < v_to
       and (v_barber is null or a.barber_id = v_barber)
  ),
  paid as (
    select p.*, a.barber_id, a.service_id from public.payments p
      join public.appointments a on a.id = p.appointment_id
     where p.status = 'confirmed'
       and (v_barber is null or a.barber_id = v_barber)
  )
  select jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'counts', jsonb_build_object(
      'total', (select count(*) from ap),
      'pending', (select count(*) from ap where status = 'pending'),
      'confirmed', (select count(*) from ap where status = 'confirmed'),
      'completed', (select count(*) from ap where status = 'completed'),
      'cancelled', (select count(*) from ap where status = 'cancelled'),
      'rejected', (select count(*) from ap where status = 'rejected'),
      'no_show', (select count(*) from ap where status = 'no_show'),
      'expired', (select count(*) from ap where status = 'expired')),
    'today', jsonb_build_object(
      'appointments', (select count(*) from public.appointments a
                         where (a.starts_at at time zone v_tz)::date = v_today
                           and a.status in ('confirmed','completed','pending')
                           and (v_barber is null or a.barber_id = v_barber)),
      'pending_requests', (select count(*) from public.appointments a
                            where a.status = 'pending' and (v_barber is null or a.barber_id = v_barber))),
    'customers_total', case when v_barber is null then (select count(*) from public.customers)
                            else (select count(distinct customer_id) from public.appointments where barber_id = v_barber) end,
    'revenue', case when v_fin then jsonb_build_object(
      'period_cents', (select coalesce(sum(amount_cents),0) from paid where paid_at >= v_from and paid_at < v_to),
      'today_cents', (select coalesce(sum(amount_cents),0) from paid where (paid_at at time zone v_tz)::date = v_today),
      'month_cents', (select coalesce(sum(amount_cents),0) from paid
                        where date_trunc('month', paid_at at time zone v_tz) = date_trunc('month', now() at time zone v_tz)),
      'pending_cents', (select coalesce(sum(p.amount_cents),0) from public.payments p
                          join public.appointments a on a.id = p.appointment_id
                         where p.status in ('pending','in_review') and a.status in ('confirmed','completed')
                           and (v_barber is null or a.barber_id = v_barber)),
      'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'cents', c) order by d), '[]'::jsonb) from (
                 select (paid_at at time zone v_tz)::date d, sum(amount_cents) c from paid
                  where paid_at >= v_from and paid_at < v_to group by 1) x),
      'by_method', (select coalesce(jsonb_agg(jsonb_build_object('method', method, 'cents', c)), '[]'::jsonb) from (
                 select method, sum(amount_cents) c from paid where paid_at >= v_from and paid_at < v_to group by 1) x)
    ) end,
    'by_barber', (select coalesce(jsonb_agg(x order by x->>'name'), '[]'::jsonb) from (
       select jsonb_build_object(
         'barber_id', b.id, 'name', b.name,
         'completed', (select count(*) from ap where ap.barber_id = b.id and ap.status = 'completed'),
         'confirmed', (select count(*) from ap where ap.barber_id = b.id and ap.status = 'confirmed'),
         'no_show', (select count(*) from ap where ap.barber_id = b.id and ap.status = 'no_show'),
         'revenue_cents', case when v_fin then (select coalesce(sum(amount_cents),0) from paid
                            where paid.barber_id = b.id and paid_at >= v_from and paid_at < v_to) end) x
       from public.barbers b where v_barber is null or b.id = v_barber) t),
    'top_services', (select coalesce(jsonb_agg(jsonb_build_object('service_id', id, 'name', name, 'count', c,
                        'revenue_cents', case when v_fin then rev end) order by c desc), '[]'::jsonb) from (
       select sv.id, sv.name, count(ap.id) c,
              (select coalesce(sum(amount_cents),0) from paid where paid.service_id = sv.id and paid_at >= v_from and paid_at < v_to) rev
         from public.services sv join ap on ap.service_id = sv.id
        where ap.status in ('confirmed','completed','pending')
        group by sv.id, sv.name order by c desc limit 10) t)
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- Privilégios de execução
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on all functions in schema public from anon, authenticated';
  end if;
end $$;

-- Públicas (anon + authenticated)
grant execute on function public.get_available_slots(uuid, date, uuid) to anon, authenticated;
grant execute on function public.request_appointment(uuid, uuid, timestamptz, text, text, public.payment_method, text, uuid) to anon, authenticated;
grant execute on function public.get_booking_by_token(uuid) to anon, authenticated;
grant execute on function public.accept_suggestion(uuid) to anon, authenticated;
grant execute on function public.cancel_booking_by_token(uuid) to anon, authenticated;

-- Equipe autenticada (cada função verifica permissões internamente)
-- Usadas dentro das políticas RLS: precisam ser executáveis também por anon (retornam falso/nulo)
grant execute on function public.current_app_role() to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.has_perm(text) to anon, authenticated;
grant execute on function public.my_barber_id() to anon, authenticated;
grant execute on function public.can_act_on_appointment(uuid) to authenticated;
grant execute on function public.check_availability(uuid, uuid, timestamptz, uuid, boolean) to authenticated;
grant execute on function public.release_expired_holds() to authenticated;
grant execute on function public.approve_appointment(uuid, uuid) to authenticated;
grant execute on function public.reject_appointment(uuid, text) to authenticated;
grant execute on function public.suggest_time(uuid, timestamptz, uuid, text) to authenticated;
grant execute on function public.reschedule_appointment(uuid, timestamptz, uuid) to authenticated;
grant execute on function public.cancel_appointment(uuid, text) to authenticated;
grant execute on function public.set_appointment_outcome(uuid, public.appointment_status) to authenticated;
grant execute on function public.create_manual_appointment(text, text, uuid, uuid, timestamptz, public.payment_method, text) to authenticated;
grant execute on function public.set_payment_status(uuid, public.payment_status, public.payment_method, int, text) to authenticated;
grant execute on function public.mark_notification_sent_manually(uuid) to authenticated;
grant execute on function public.dashboard_stats(date, date, uuid) to authenticated;

-- Somente servidor (service_role): comprovantes, lembretes e manutenção
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on all functions in schema public to service_role';
  end if;
end $$;
