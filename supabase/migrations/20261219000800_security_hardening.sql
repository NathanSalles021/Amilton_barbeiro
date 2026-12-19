-- Endurecimento de segurança (compatível com a versão anterior do site: pode ser aplicada a qualquer momento).
--
-- 1) Funções de manutenção/uso interno não ficam expostas a usuários logados.
--    Qualquer pessoa pode criar conta de cliente ("Minha conta"), então "authenticated" não é sinônimo de equipe.
--    Elas continuam sendo chamadas por dentro das funções SECURITY DEFINER e pelo servidor (service_role).
-- 2) request_appointment_server: o pedido público passa a ser feito só pelo servidor do site (chave secreta),
--    depois do limite de tentativas e do captcha. Mantém o vínculo com a conta do cliente logado
--    (auth.uid() lê request.jwt.claim.sub, definido aqui só durante a transação).

revoke execute on function public.release_expired_holds() from public;
revoke execute on function public.check_availability(uuid, uuid, timestamptz, uuid, boolean) from public;

create or replace function public.request_appointment_server(
  p_customer_user uuid,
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
language plpgsql security invoker set search_path = public as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_customer_user::text, ''), true);
  return public.request_appointment(p_service, p_barber, p_starts_at, p_name, p_phone,
    p_payment_method, p_notes, p_previous_token, p_coupon);
end $$;

revoke execute on function public.request_appointment_server(uuid, uuid, uuid, timestamptz, text, text, public.payment_method, text, uuid, text) from public;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function public.release_expired_holds() from anon, authenticated';
    execute 'revoke execute on function public.check_availability(uuid, uuid, timestamptz, uuid, boolean) from anon, authenticated';
    execute 'revoke execute on function public.request_appointment_server(uuid, uuid, uuid, timestamptz, text, text, public.payment_method, text, uuid, text) from anon, authenticated';
    execute 'grant execute on function public.request_appointment_server(uuid, uuid, uuid, timestamptz, text, text, public.payment_method, text, uuid, text) to service_role';
    execute 'grant execute on function public.release_expired_holds(), public.check_availability(uuid, uuid, timestamptz, uuid, boolean) to service_role';
  end if;
end $$;
