-- Dados reais identificados no sistema atual (inBarber), dez/2026.
-- Expedientes NÃO são criados aqui: configure em Painel > Profissionais > Horários.
-- Revise quais serviços cada profissional realiza (inicialmente todos habilitados).

insert into public.shop_settings (id, name, instagram_url, slot_interval_minutes)
values (true, 'Barbearia dos Mano', 'https://www.instagram.com/amiltonbarbeiro_/', 10)
on conflict (id) do nothing;

insert into public.services (name, price_cents, duration_minutes, display_order) values
  ('Corte & Barba',        6000, 50, 1),
  ('Corte',                4500, 40, 2),
  ('Pezinho',              1500, 10, 3),
  ('Corte e cavanhaque',   5000, 45, 4),
  ('Corte e pigmentação',  6000, 50, 5),
  ('Nevou',               14000, 20, 6),
  ('Reflexo',             12000, 30, 7),
  ('Luzes',               13000, 30, 8),
  ('Colometria',          14500, 15, 9);

insert into public.barbers (name, display_order) values
  ('Lucas', 1), ('Amilton', 2), ('Geovani', 3);

insert into public.barber_services (barber_id, service_id)
select b.id, s.id from public.barbers b cross join public.services s;
