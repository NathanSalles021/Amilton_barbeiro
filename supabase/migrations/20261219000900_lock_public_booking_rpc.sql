-- ATENÇÃO: aplique SÓ DEPOIS de publicar a versão do site que usa request_appointment_server
-- (senão o formulário de agendamento da versão antiga para de funcionar).
--
-- Impede chamar o pedido de agendamento e a consulta de cupom direto pela API do Supabase com a
-- chave pública (que fica no navegador). Assim o limite de tentativas e o captcha do site não podem
-- ser contornados, e os códigos de cupom não podem ser testados em massa.
-- Continuam públicas: horários livres (get_available_slots) e as ações pelo link secreto do pedido.

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function public.request_appointment(uuid, uuid, timestamptz, text, text, public.payment_method, text, uuid, text) from anon, authenticated';
    execute 'revoke execute on function public.preview_coupon(text, uuid) from anon, authenticated';
    execute 'grant execute on function public.request_appointment(uuid, uuid, timestamptz, text, text, public.payment_method, text, uuid, text) to service_role';
    execute 'grant execute on function public.preview_coupon(text, uuid) to service_role';
  end if;
end $$;
