-- OPCIONAL: rotina no próprio Supabase (pg_cron), sem depender do servidor do site (complementa o /api/cron).
-- Libera retenções vencidas, expira pedidos e enfileira lembretes a cada 10 minutos.
-- Ative a extensão pg_cron em Database > Extensions antes de executar.
select cron.schedule('bdm-manutencao', '*/10 * * * *', $$
  select public.release_expired_holds();
  select public.enqueue_reminders();
$$);
