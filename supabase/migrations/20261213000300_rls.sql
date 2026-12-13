-- =====================================================================
-- Row Level Security
-- Regra geral: leitura pública apenas do conteúdo da vitrine;
-- agendamentos/pagamentos só mudam por funções (RPC) que validam tudo.
-- =====================================================================

alter table public.shop_settings      enable row level security;
alter table public.profiles           enable row level security;
alter table public.admin_permissions  enable row level security;
alter table public.barbers            enable row level security;
alter table public.services           enable row level security;
alter table public.barber_services    enable row level security;
alter table public.working_hours      enable row level security;
alter table public.schedule_overrides enable row level security;
alter table public.schedule_blocks    enable row level security;
alter table public.customers          enable row level security;
alter table public.appointments       enable row level security;
alter table public.payments           enable row level security;
alter table public.payment_receipts   enable row level security;
alter table public.gallery_images     enable row level security;
alter table public.reviews            enable row level security;
alter table public.notifications      enable row level security;
alter table public.audit_log          enable row level security;

-- Configurações: leitura pública (nome, endereço, PIX etc. são exibidos no site)
create policy settings_read on public.shop_settings for select using (true);
create policy settings_write on public.shop_settings for update
  using (public.has_perm('settings.manage') or public.has_perm('content.manage'))
  with check (public.has_perm('settings.manage') or public.has_perm('content.manage'));

-- Perfis: cada um lê o próprio; proprietário gerencia todos
create policy profiles_self_read on public.profiles for select
  using (id = auth.uid() or public.current_app_role() = 'owner'
         or (public.is_staff() and public.current_app_role() = 'admin'));
create policy profiles_owner_write on public.profiles for all
  using (public.current_app_role() = 'owner') with check (public.current_app_role() = 'owner');

create policy perms_read on public.admin_permissions for select
  using (profile_id = auth.uid() or public.current_app_role() = 'owner');
create policy perms_owner_write on public.admin_permissions for all
  using (public.current_app_role() = 'owner') with check (public.current_app_role() = 'owner');

-- Vitrine: profissionais e serviços ativos são públicos
create policy barbers_public_read on public.barbers for select using (active or public.is_staff());
create policy barbers_write on public.barbers for all
  using (public.has_perm('barbers.manage')) with check (public.has_perm('barbers.manage'));
-- Barbeiro pode editar o próprio perfil público (nome/bio/foto)
create policy barbers_self_update on public.barbers for update
  using (id = public.my_barber_id()) with check (id = public.my_barber_id());

create policy services_public_read on public.services for select using (active or public.is_staff());
create policy services_write on public.services for all
  using (public.has_perm('services.manage')) with check (public.has_perm('services.manage'));

create policy barber_services_read on public.barber_services for select using (true);
create policy barber_services_write on public.barber_services for all
  using (public.has_perm('barbers.manage') or public.has_perm('services.manage'))
  with check (public.has_perm('barbers.manage') or public.has_perm('services.manage'));

-- Expediente e bloqueios: equipe lê; gestor de agenda edita
create policy wh_read on public.working_hours for select using (public.is_staff());
create policy wh_write on public.working_hours for all
  using (public.has_perm('schedule.manage')) with check (public.has_perm('schedule.manage'));

create policy so_read on public.schedule_overrides for select using (public.is_staff());
create policy so_write on public.schedule_overrides for all
  using (public.has_perm('schedule.manage')) with check (public.has_perm('schedule.manage'));

create policy sb_read on public.schedule_blocks for select using (public.is_staff());
create policy sb_write on public.schedule_blocks for all
  using (public.has_perm('schedule.manage')) with check (public.has_perm('schedule.manage'));

-- Clientes: gestores veem todos; barbeiro só quem já teve atendimento com ele
create policy customers_read on public.customers for select using (
  public.has_perm('customers.manage') or public.has_perm('appointments.manage')
  or exists (select 1 from public.appointments a
              where a.customer_id = customers.id and a.barber_id = public.my_barber_id()));
create policy customers_write on public.customers for all
  using (public.has_perm('customers.manage')) with check (public.has_perm('customers.manage'));

-- Agendamentos: leitura conforme papel; escrita só via RPC
create policy appointments_read on public.appointments for select using (
  public.has_perm('appointments.manage') or public.has_perm('reports.view')
  or barber_id = public.my_barber_id());
-- Observações internas editáveis por gestores
create policy appointments_notes on public.appointments for update
  using (public.has_perm('appointments.manage')) with check (public.has_perm('appointments.manage'));
revoke update on public.appointments from authenticated;
grant update (internal_notes) on public.appointments to authenticated;

-- Pagamentos: financeiro global; barbeiro vê os dos próprios atendimentos
create policy payments_read on public.payments for select using (
  public.has_perm('finance.view') or public.has_perm('appointments.manage')
  or exists (select 1 from public.appointments a where a.id = payments.appointment_id and a.barber_id = public.my_barber_id()));

create policy receipts_read on public.payment_receipts for select using (
  public.has_perm('finance.view') or public.has_perm('finance.manage'));

-- Conteúdo público
create policy gallery_read on public.gallery_images for select using (published or public.is_staff());
create policy gallery_write on public.gallery_images for all
  using (public.has_perm('content.manage')) with check (public.has_perm('content.manage'));

create policy reviews_read on public.reviews for select using (published or public.is_staff());
create policy reviews_write on public.reviews for all
  using (public.has_perm('content.manage')) with check (public.has_perm('content.manage'));

-- Notificações
create policy notifications_read on public.notifications for select using (
  public.has_perm('appointments.manage')
  or exists (select 1 from public.appointments a where a.id = notifications.appointment_id and a.barber_id = public.my_barber_id()));

-- Auditoria: somente proprietário
create policy audit_read on public.audit_log for select using (public.current_app_role() = 'owner');

-- Anônimos não leem dados privados diretamente
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on public.customers, public.appointments, public.payments, public.payment_receipts,
             public.notifications, public.audit_log, public.profiles, public.admin_permissions,
             public.working_hours, public.schedule_overrides, public.schedule_blocks from anon';
  end if;
end $$;
