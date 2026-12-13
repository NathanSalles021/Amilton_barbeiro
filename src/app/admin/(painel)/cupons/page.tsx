import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listServices } from "@/lib/admin/queries";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fmtDate, money } from "@/lib/format";
import { CouponCreateForm, CouponToggle } from "./forms";

export const metadata = { title: "Cupons" };

type Coupon = {
  id: string; code: string; description: string | null; discount_type: "percent" | "fixed"; discount_value: number;
  max_redemptions: number | null; max_per_customer: number | null; min_order_cents: number;
  valid_from: string | null; valid_until: string | null; service_ids: string[] | null; active: boolean;
};

export default async function CouponsPage() {
  await requireStaff("coupons.manage");
  const sb = await createClient();
  const [services, { data: coupons }, { data: uses }] = await Promise.all([
    listServices(),
    sb.from("coupons").select("id, code, description, discount_type, discount_value, max_redemptions, max_per_customer, min_order_cents, valid_from, valid_until, service_ids, active").order("created_at", { ascending: false }),
    sb.from("appointments").select("coupon_id, status, discount_cents").not("coupon_id", "is", null),
  ]);
  const usage = new Map<string, { count: number; discount: number }>();
  for (const u of uses ?? []) {
    if (["rejected", "cancelled", "expired"].includes(u.status as string)) continue;
    const k = u.coupon_id as string;
    const cur = usage.get(k) ?? { count: 0, discount: 0 };
    usage.set(k, { count: cur.count + 1, discount: cur.discount + ((u.discount_cents as number) ?? 0) });
  }
  const svcName = new Map(services.map((s) => [s.id, s.name]));
  const now = Date.now();
  const list = (coupons ?? []) as Coupon[];

  return (
    <>
      <PageHeader title="Cupons de desconto" description="O desconto é aplicado no pedido de agendamento e gravado no valor do pagamento. Pedidos recusados, cancelados ou expirados liberam o uso." />
      <Card className="mb-6"><h2 className="mb-4 font-semibold">Novo cupom</h2><CouponCreateForm services={services.map((s) => ({ id: s.id, name: s.name }))} /></Card>
      {list.length === 0 ? (
        <EmptyState title="Nenhum cupom criado" text="Crie um cupom acima para oferecer desconto no agendamento online." />
      ) : (
        <div className="space-y-3">
          {list.map((c) => {
            const u = usage.get(c.id) ?? { count: 0, discount: 0 };
            const expired = c.valid_until ? new Date(c.valid_until).getTime() < now : false;
            return (
              <Card key={c.id} className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-2xl tracking-wider text-gold-light">{c.code}</span>
                    <Badge className={c.active && !expired ? "bg-emerald-500/10 text-emerald-300 ring-emerald-500/30" : "bg-white/5 text-smoke ring-white/10"}>
                      {!c.active ? "Inativo" : expired ? "Vencido" : "Ativo"}
                    </Badge>
                  </div>
                  <p className="text-sm">
                    {c.discount_type === "percent" ? `${c.discount_value}% de desconto` : `${money(c.discount_value)} de desconto`}
                    {c.min_order_cents > 0 && ` · serviço a partir de ${money(c.min_order_cents)}`}
                  </p>
                  {c.description && <p className="text-xs text-smoke">{c.description}</p>}
                  <p className="text-xs text-smoke">
                    Usos: {u.count}{c.max_redemptions ? ` de ${c.max_redemptions}` : ""}
                    {c.max_per_customer ? ` · até ${c.max_per_customer} por cliente` : ""}
                    {` · descontos concedidos: ${money(u.discount)}`}
                  </p>
                  <p className="text-xs text-smoke">
                    {c.valid_from || c.valid_until
                      ? `Validade: ${c.valid_from ? fmtDate(c.valid_from) : "sem início"} até ${c.valid_until ? fmtDate(c.valid_until) : "sem fim"}`
                      : "Sem prazo de validade"}
                    {" · "}
                    {c.service_ids?.length ? c.service_ids.map((id) => svcName.get(id) ?? "serviço removido").join(", ") : "Todos os serviços"}
                  </p>
                </div>
                <CouponToggle id={c.id} active={c.active} />
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
