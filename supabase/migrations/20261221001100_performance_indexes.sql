-- Desempenho (recomendações do Supabase Performance Advisor). Somente ADIÇÕES e troca de política
-- por uma equivalente: nenhum dado é alterado ou removido, e as regras de acesso continuam as mesmas.
--
-- 1) Índices nas chaves estrangeiras usadas em consultas e na verificação de exclusões
--    (sem índice, apagar/consultar por essas colunas varre a tabela inteira).
create index if not exists appointments_service_id_idx           on public.appointments (service_id);
create index if not exists appointments_previous_appointment_idx on public.appointments (previous_appointment_id);
create index if not exists appointments_suggested_barber_idx     on public.appointments (suggested_barber_id);
create index if not exists barber_services_service_id_idx        on public.barber_services (service_id);
create index if not exists gallery_images_barber_id_idx          on public.gallery_images (barber_id);
create index if not exists notifications_appointment_id_idx      on public.notifications (appointment_id);
create index if not exists notifications_customer_id_idx         on public.notifications (customer_id);
create index if not exists payment_receipts_payment_id_idx       on public.payment_receipts (payment_id);
create index if not exists schedule_blocks_barber_id_idx         on public.schedule_blocks (barber_id);

-- 2) Mesmas regras, com auth.uid() avaliado uma vez por consulta (e não uma vez por linha).
drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select
  using (id = (select auth.uid()) or public.current_app_role() = 'owner'
         or (public.is_staff() and public.current_app_role() = 'admin'));

drop policy if exists perms_read on public.admin_permissions;
create policy perms_read on public.admin_permissions for select
  using (profile_id = (select auth.uid()) or public.current_app_role() = 'owner');
