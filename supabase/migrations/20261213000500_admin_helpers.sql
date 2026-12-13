-- Substitui o expediente semanal de um profissional de forma atômica.
-- p_rows: [{"weekday":1,"start":"09:00","end":"12:00"}, ...]
create or replace function public.set_working_hours(p_barber uuid, p_rows jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_perm('schedule.manage');
  if not exists (select 1 from public.barbers where id = p_barber) then raise exception 'NOT_FOUND'; end if;
  delete from public.working_hours where barber_id = p_barber;
  insert into public.working_hours(barber_id, weekday, start_time, end_time)
  select p_barber, (r->>'weekday')::smallint, (r->>'start')::time, (r->>'end')::time
    from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) r;
end $$;

-- Define os serviços realizados por um profissional de forma atômica.
create or replace function public.set_barber_services(p_barber uuid, p_services uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_perm('barbers.manage');
  delete from public.barber_services where barber_id = p_barber and not (service_id = any (coalesce(p_services, '{}')));
  insert into public.barber_services(barber_id, service_id)
  select p_barber, unnest(coalesce(p_services, '{}')) on conflict do nothing;
end $$;

-- Define os profissionais habilitados para um serviço.
create or replace function public.set_service_barbers(p_service uuid, p_barbers uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_perm('services.manage');
  delete from public.barber_services where service_id = p_service and not (barber_id = any (coalesce(p_barbers, '{}')));
  insert into public.barber_services(barber_id, service_id)
  select unnest(coalesce(p_barbers, '{}')), p_service on conflict do nothing;
end $$;

-- Permissões do administrador (somente proprietário)
create or replace function public.set_admin_permissions(p_profile uuid, p_perms text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.current_app_role() is distinct from 'owner' then raise exception 'FORBIDDEN'; end if;
  delete from public.admin_permissions where profile_id = p_profile;
  insert into public.admin_permissions(profile_id, permission) select p_profile, unnest(coalesce(p_perms, '{}'));
end $$;

revoke execute on function public.set_working_hours(uuid, jsonb), public.set_barber_services(uuid, uuid[]),
  public.set_service_barbers(uuid, uuid[]), public.set_admin_permissions(uuid, text[]) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function public.set_working_hours(uuid, jsonb), public.set_barber_services(uuid, uuid[]),
      public.set_service_barbers(uuid, uuid[]), public.set_admin_permissions(uuid, text[]) from anon';
  end if;
end $$;
grant execute on function public.set_working_hours(uuid, jsonb), public.set_barber_services(uuid, uuid[]),
  public.set_service_barbers(uuid, uuid[]), public.set_admin_permissions(uuid, text[]) to authenticated, service_role;

-- O barbeiro pode editar o próprio perfil público, mas não campos administrativos.
create or replace function public.barbers_guard_admin_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_perm('barbers.manage') then
    if new.active is distinct from old.active or new.profile_id is distinct from old.profile_id
       or new.display_order is distinct from old.display_order then
      raise exception 'FORBIDDEN';
    end if;
  end if;
  return new;
end $$;
create trigger barbers_guard_admin_fields before update on public.barbers
for each row execute function public.barbers_guard_admin_fields();

-- Visão de clientes com histórico (respeita o RLS de quem consulta)
create view public.customer_overview with (security_invoker = true) as
select c.*,
       count(a.id) filter (where a.status = 'completed') as visits,
       max(a.starts_at) filter (where a.status = 'completed') as last_visit,
       count(a.id) filter (where a.status = 'no_show') as no_shows,
       min(a.starts_at) filter (where a.status in ('confirmed') and a.starts_at > now()) as next_visit
  from public.customers c
  left join public.appointments a on a.customer_id = c.id
 group by c.id;
revoke all on public.customer_overview from anon;
grant select on public.customer_overview to authenticated;

-- Quem tem só "content.manage" altera textos e imagens, não PIX nem regras de agenda.
create or replace function public.settings_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  content_cols text[] := array['tagline','headline','subheadline','about_text','history_text','differentials',
    'logo_path','hero_image_path','about_image_path','seo_description','opening_hours','updated_at'];
  k text;
begin
  if auth.uid() is null or public.has_perm('settings.manage') then return new; end if;
  for k in select key from jsonb_each(to_jsonb(new)) loop
    if not (k = any (content_cols)) and (to_jsonb(new)->k) is distinct from (to_jsonb(old)->k) then
      raise exception 'FORBIDDEN';
    end if;
  end loop;
  return new;
end $$;
create trigger shop_settings_guard before update on public.shop_settings
for each row execute function public.settings_guard();

-- Funções de gatilho não precisam ser executáveis pelos papéis da API
revoke execute on function public.barbers_guard_admin_fields(), public.settings_guard() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function public.barbers_guard_admin_fields(), public.settings_guard() from anon, authenticated';
  end if;
end $$;
