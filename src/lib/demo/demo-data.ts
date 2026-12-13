// Dados FICTÍCIOS só para a demonstração local (o site mostra um aviso de "modo demonstração").
// Logins: dono@demo.local, lucas@demo.local, amilton@demo.local, geovani@demo.local (senha: demo1234)
export const DEMO_LOGINS = [
  { email: "dono@demo.local", role: "Proprietário" },
  { email: "lucas@demo.local", role: "Barbeiro (Lucas)" },
  { email: "amilton@demo.local", role: "Barbeiro (Amilton)" },
  { email: "geovani@demo.local", role: "Barbeiro (Geovani)" },
];
export const DEMO_PASSWORD = "demo1234";

export const DEMO_DATA_SQL = `
do $$
declare
  v_owner uuid; v_uid uuid; b record; s record;
  v_tz text := 'America/Sao_Paulo';
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_day date; v_start timestamptz; v_status public.appointment_status; v_method public.payment_method;
  v_cust uuid; v_appt uuid; v_svc record; i int := 0; d int; slot time;
  v_names text[] := array['João Pereira','Marcos Silva','Rafael Souza','Bruno Lima','Diego Alves','Felipe Rocha',
    'Gustavo Martins','Henrique Costa','Igor Ribeiro','Leonardo Gomes','Matheus Araújo','Pedro Carvalho',
    'Thiago Barbosa','Vinícius Teixeira','Carlos Mendes','André Moreira'];
  v_methods public.payment_method[] := array['pix','cash','debit_card','credit_card','pix_in_person'];
  v_slots time[] := array['09:00','10:00','11:00','14:00','15:30','17:00']::time[];
  v_services uuid[];
  v_barbers uuid[];
begin
  -- Usuários e perfis
  insert into auth.users (email, encrypted_password) values ('dono@demo.local', crypt('demo1234', gen_salt('bf'))) returning id into v_owner;
  insert into public.profiles (id, full_name, email, role) values (v_owner, 'Proprietário (demo)', 'dono@demo.local', 'owner');
  for b in select id, name from public.barbers order by display_order loop
    insert into auth.users (email, encrypted_password) values (lower(b.name) || '@demo.local', crypt('demo1234', gen_salt('bf'))) returning id into v_uid;
    insert into public.profiles (id, full_name, email, role) values (v_uid, b.name, lower(b.name) || '@demo.local', 'barber');
    update public.barbers set profile_id = v_uid where id = b.id;
    -- Expediente de demonstração: terça a sábado, 09h–12h e 13h–19h
    insert into public.working_hours (barber_id, weekday, start_time, end_time)
      select b.id, w, t1, t2 from generate_series(2, 6) w,
        (values ('09:00'::time, '12:00'::time), ('13:00'::time, '19:00'::time)) x(t1, t2);
  end loop;

  update public.shop_settings set
    tagline = 'Modo demonstração',
    pix_key = 'pix-demonstracao@exemplo.com', pix_key_type = 'email',
    pix_receiver_name = 'Barbearia dos Mano (demonstração)',
    min_advance_minutes = 30;

  insert into public.coupons (code, description, discount_type, discount_value, max_redemptions, created_by)
  values ('BEMVINDO10', '10% de desconto no primeiro atendimento (demonstração)', 'percent', 10, 50, v_owner);

  -- Clientes fictícios
  for d in 1 .. array_length(v_names, 1) loop
    insert into public.customers (name, phone) values (v_names[d], '55119' || lpad((90000000 + d * 7919)::text, 8, '0'));
  end loop;

  select array_agg(id order by display_order) into v_services from public.services where duration_minutes <= 50;
  select array_agg(id order by display_order) into v_barbers from public.barbers;

  -- Agenda: últimos 30 dias (concluídos e pagos) e próximos 6 dias (confirmados e pendentes)
  for d in -30 .. 6 loop
    v_day := v_today + d;
    if extract(dow from v_day) not between 2 and 6 then continue; end if;
    for b in select unnest(v_barbers) as id, generate_subscripts(v_barbers, 1) as k loop
      foreach slot in array v_slots loop
        i := i + 1;
        if (i * 7 + d * 3 + b.k) % 5 in (0, 3) then continue; end if;  -- deixa horários livres
        v_start := (v_day + slot) at time zone v_tz;
        select * into v_svc from public.services where id = v_services[1 + (i % array_length(v_services, 1))];
        select id into v_cust from public.customers order by id offset (i % array_length(v_names, 1)) limit 1;
        v_method := v_methods[1 + (i % 5)];
        if v_start + make_interval(mins => v_svc.duration_minutes) < now() then
          v_status := case when i % 13 = 0 then 'no_show' else 'completed' end;
        elsif d between 0 and 2 and i % 4 = 0 then
          v_status := 'pending';
        else
          v_status := 'confirmed';
        end if;
        insert into public.appointments (customer_id, barber_id, service_id, starts_at, ends_at, blocked_until, status, source,
          holds_slot, hold_expires_at, price_cents, original_price_cents, payment_method, approved_by, approved_at, created_at)
        values (v_cust, b.id, v_svc.id, v_start, v_start + make_interval(mins => v_svc.duration_minutes),
          v_start + make_interval(mins => v_svc.duration_minutes + v_svc.buffer_minutes), v_status,
          (case when v_status = 'pending' or i % 3 = 0 then 'public' else 'admin' end)::public.appointment_source,
          v_status in ('pending','confirmed','completed'),
          case when v_status = 'pending' then now() + interval '2 hours' end,
          v_svc.price_cents, v_svc.price_cents, v_method,
          case when v_status <> 'pending' then v_owner end,
          case when v_status <> 'pending' then least(v_start, now()) - interval '1 day' end,
          case when v_status = 'pending' then now() - make_interval(mins => i % 50) else least(v_start, now()) - interval '2 days' end)
        returning id into v_appt;
        insert into public.payments (appointment_id, method, amount_cents, status, paid_at, confirmed_by)
        values (v_appt, v_method, v_svc.price_cents,
          (case v_status when 'completed' then 'confirmed' when 'no_show' then 'cancelled' else 'pending' end)::public.payment_status,
          case when v_status = 'completed' then v_start + make_interval(mins => v_svc.duration_minutes) end,
          case when v_status = 'completed' then v_owner end);
        if v_status = 'pending' then
          perform public.enqueue_notification(v_appt, 'request_received');
        end if;
      end loop;
    end loop;
  end loop;
end $$;
`;
