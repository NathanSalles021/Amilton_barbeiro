/**
 * Agendador interno (opcional), para hospedagens sem cron gerenciado, como a Hostinger.
 * Com INTERNAL_CRON_MINUTES=10 (e CRON_SECRET definido), o próprio servidor chama /api/cron
 * a cada 10 minutos. Use UM só método de agendamento: este OU o Cron Job do hPanel.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production") return;
  const minutes = Number(process.env.INTERNAL_CRON_MINUTES ?? 0);
  const secret = process.env.CRON_SECRET;
  if (!minutes || minutes < 1 || !secret) return;

  const g = globalThis as unknown as { __bdmCron?: boolean };
  if (g.__bdmCron) return;
  g.__bdmCron = true;

  const port = process.env.PORT || "3000";
  const url = `http://127.0.0.1:${port}/api/cron`;
  const tick = async () => {
    try {
      const res = await fetch(url, { headers: { authorization: `Bearer ${secret}` }, cache: "no-store" });
      if (!res.ok) console.error(`[cron] /api/cron respondeu ${res.status}`);
    } catch (e) {
      console.error("[cron] falha ao executar a rotina", e);
    }
  };
  // Primeira execução 1 min após iniciar (servidor já pronto para responder)
  setTimeout(() => {
    void tick();
    setInterval(() => void tick(), minutes * 60_000).unref?.();
  }, 60_000).unref?.();
  console.log(`[cron] agendador interno ativo: a cada ${minutes} min`);
}
