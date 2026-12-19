"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, Clock, Loader2, Shuffle, Tag, User, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { cn } from "@/components/ui/cn";
import { Turnstile } from "@/components/ui/turnstile";
import {
  PAYMENT_METHOD_LABEL, WEEKDAYS_SHORT, addDaysKey, fmtDateLong, fmtTime, localDateKey, money, weekdayOfKey,
} from "@/lib/format";
import type { PaymentMethod, Service } from "@/lib/types";
import { fetchSlots, previewCoupon, submitRequest, type CouponPreview } from "./actions";

type Svc = Service & { image_url: string | null };
type Pro = { id: string; name: string; photo_url: string | null; specialties: string[]; service_ids: string[] };
type Slot = { barber_id: string; starts_at: string };
const STEPS = ["Serviço", "Profissional", "Horário", "Seus dados", "Pagamento", "Revisão"];

function maskPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
}

export function BookingWizard(props: {
  services: Svc[]; barbers: Pro[]; maxAdvanceDays: number; methods: PaymentMethod[];
  pix: { key: string; receiver: string | null; instructions: string | null } | null;
  holdMinutes: number; initialServiceId?: string; initialBarberId?: string;
  previous: { token: string; name: string; phone: string } | null;
}) {
  const { services, barbers, methods } = props;
  const router = useRouter();
  const initialService = services.find((s) => s.id === props.initialServiceId) ?? null;
  const initialBarber = barbers.find((b) => b.id === props.initialBarberId) ?? null;

  const [step, setStep] = useState(initialService ? (initialBarber ? 2 : 1) : 0);
  const [serviceId, setServiceId] = useState<string | null>(initialService?.id ?? null);
  const [barberId, setBarberId] = useState<string | null>(initialBarber && initialService && initialBarber.service_ids.includes(initialService.id) ? initialBarber.id : null);
  const [preferredBarber] = useState<string | null>(initialBarber?.id ?? null);
  const [date, setDate] = useState(localDateKey());
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState(props.previous?.name ?? "");
  const [phone, setPhone] = useState(props.previous ? maskPhone(props.previous.phone) : "");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState<PaymentMethod | null>(methods.length === 1 ? methods[0] : null);
  const [error, setError] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, startCoupon] = useTransition();
  const [loadingSlots, startSlots] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);

  // Se veio de "Agendar com X", sem serviço escolhido: leva ao passo do profissional já marcado
  useEffect(() => {
    if (!props.previous) {
      try {
        const saved = JSON.parse(localStorage.getItem("bdm_cliente") ?? "null");
        if (saved && !name) { setName(saved.name ?? ""); setPhone(saved.phone ?? ""); }
      } catch { /* ignore */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const eligible = useMemo(() => barbers.filter((b) => serviceId && b.service_ids.includes(serviceId)), [barbers, serviceId]);
  const barberName = (id: string) => barbers.find((b) => b.id === id)?.name ?? "";

  const days = useMemo(() => {
    const today = localDateKey();
    return Array.from({ length: props.maxAdvanceDays + 1 }, (_, i) => addDaysKey(today, i));
  }, [props.maxAdvanceDays]);

  // Carrega horários quando serviço/profissional/data mudam
  useEffect(() => {
    if (step !== 2 || !serviceId) return;
    setSlot(null); setSlots(null); setSlotError(null);
    startSlots(async () => {
      const r = await fetchSlots(serviceId, date, barberId);
      if (r.ok) setSlots(r.data ?? []);
      else setSlotError(r.error);
    });
  }, [step, serviceId, barberId, date]);

  // Para "qualquer profissional", um horário aparece uma vez (o servidor escolhe quem atende)
  const visibleSlots = useMemo(() => {
    if (!slots) return [];
    if (barberId) return slots;
    const seen = new Set<string>();
    return slots.filter((s) => (seen.has(s.starts_at) ? false : (seen.add(s.starts_at), true)));
  }, [slots, barberId]);

  const phoneDigits = phone.replace(/\D/g, "");
  const dataValid = name.trim().split(/\s+/).length >= 2 && name.trim().length >= 3 && /^\d{10,11}$/.test(phoneDigits);

  // O desconto depende do serviço: trocar o serviço remove o cupom aplicado
  useEffect(() => { setCoupon(null); setCouponError(null); }, [serviceId]);

  function applyCoupon() {
    if (!serviceId || !couponInput.trim()) return;
    setCouponError(null);
    startCoupon(async () => {
      const r = await previewCoupon(couponInput.trim().toUpperCase(), serviceId);
      if (r.ok && r.data) setCoupon(r.data);
      else if (!r.ok) { setCoupon(null); setCouponError(r.error); }
    });
  }

  function go(n: number) { setError(null); setStep(n); window.scrollTo({ top: 0, behavior: "smooth" }); }

  function submit() {
    if (!service || !slot || !method) return;
    setError(null);
    startSubmit(async () => {
      const r = await submitRequest({
        serviceId: service.id, barberId: barberId, startsAt: slot.starts_at, name: name.trim(), phone: phoneDigits,
        paymentMethod: method, notes: notes.trim() || undefined, previousToken: props.previous?.token,
        coupon: coupon?.code, captcha: captcha ?? undefined,
      });
      setCaptchaReset((n) => n + 1); // token do captcha é de uso único
      if (r.ok && r.data) {
        try { localStorage.setItem("bdm_cliente", JSON.stringify({ name: name.trim(), phone })); } catch { /* ignore */ }
        router.push(`/agendamento/${r.data.token}?novo=1`);
      } else if (!r.ok) {
        if (/indispon|ocupado/i.test(r.error)) { setSlot(null); go(2); }
        else if (/cupom/i.test(r.error)) { setCoupon(null); setCouponError(r.error); go(4); }
        setError(r.error);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  return (
    <div>
      {/* Progresso */}
      <ol className="mb-6 flex gap-1.5" aria-label="Etapas">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1">
            <div className={cn("h-1 rounded-full", i <= step ? "bg-gold" : "bg-steel")} />
            <span className={cn("mt-1.5 hidden text-[11px] uppercase tracking-wider sm:block", i === step ? "text-gold-light" : "text-smoke")}>{label}</span>
          </li>
        ))}
      </ol>
      {step > 0 && (
        <button onClick={() => go(step - 1)} className="mb-3 inline-flex items-center gap-1 text-sm text-smoke hover:text-bone">
          <ChevronLeft className="size-4" /> Voltar
        </button>
      )}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

      {/* 1. Serviço */}
      {step === 0 && (
        <section aria-labelledby="h-servico">
          <h1 id="h-servico" className="font-display text-4xl uppercase">Qual serviço?</h1>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {services.map((s) => {
              const available = barbers.some((b) => b.service_ids.includes(s.id));
              return (
                <li key={s.id}>
                  <button disabled={!available}
                    onClick={() => {
                      setServiceId(s.id);
                      const keep = preferredBarber && barbers.find((b) => b.id === preferredBarber)?.service_ids.includes(s.id);
                      setBarberId(keep ? preferredBarber : null);
                      go(keep ? 2 : 1);
                    }}
                    className={cn("flex w-full items-center gap-3 rounded-2xl border bg-graphite/70 p-3 text-left transition hover:border-gold/50 disabled:opacity-40",
                      serviceId === s.id ? "border-gold" : "border-white/5")}>
                    {s.image_url
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={s.image_url} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
                      : <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-steel font-display text-2xl text-gold/70">{s.name.slice(0, 1)}</div>}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{s.name}</p>
                      <p className="mt-0.5 flex items-center gap-3 text-sm text-smoke">
                        <span className="text-gold-light">{money(s.price_cents)}</span>
                        <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{s.duration_minutes} min</span>
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 2. Profissional */}
      {step === 1 && service && (
        <section aria-labelledby="h-pro">
          <h1 id="h-pro" className="font-display text-4xl uppercase">Com quem?</h1>
          <p className="text-sm text-smoke">{service.name}</p>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <li>
              <button onClick={() => { setBarberId(null); go(2); }}
                className={cn("flex h-full w-full flex-col items-center justify-center gap-2 rounded-2xl border bg-graphite/70 p-4 text-center hover:border-gold/50",
                  barberId === null ? "border-gold" : "border-white/5")}>
                <Shuffle className="size-8 text-gold" />
                <span className="font-semibold">Qualquer profissional disponível</span>
                <span className="text-xs text-smoke">Mais horários</span>
              </button>
            </li>
            {eligible.map((b) => (
              <li key={b.id}>
                <button onClick={() => { setBarberId(b.id); go(2); }}
                  className={cn("w-full overflow-hidden rounded-2xl border bg-graphite/70 text-left hover:border-gold/50", barberId === b.id ? "border-gold" : "border-white/5")}>
                  <div className="aspect-square bg-steel">
                    {b.photo_url
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={b.photo_url} alt={b.name} className="size-full object-cover" />
                      : <div className="grid size-full place-items-center"><User className="size-10 text-gold/60" /></div>}
                  </div>
                  <div className="p-3">
                    <p className="font-semibold">{b.name}</p>
                    {b.specialties.length > 0 && <p className="truncate text-xs text-smoke">{b.specialties.join(" · ")}</p>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 3. Data e horário */}
      {step === 2 && service && (
        <section aria-labelledby="h-hora">
          <h1 id="h-hora" className="font-display text-4xl uppercase">Quando?</h1>
          <p className="text-sm text-smoke">{service.name} · {barberId ? barberName(barberId) : "Qualquer profissional"}</p>
          <div className="-mx-4 mt-5 flex snap-x gap-2 overflow-x-auto px-4 pb-2 no-scrollbar" role="listbox" aria-label="Dia">
            {days.map((d, i) => (
              <button key={d} role="option" aria-selected={d === date} onClick={() => setDate(d)}
                className={cn("flex w-16 shrink-0 snap-start flex-col items-center rounded-xl border py-2.5",
                  d === date ? "border-gold bg-gradient-to-b from-gold to-gold-dark text-ink" : "border-white/5 bg-graphite text-bone")}>
                <span className="text-[11px] font-semibold">{WEEKDAYS_SHORT[weekdayOfKey(d)]}</span>
                <span className="font-display text-2xl leading-tight">{i === 0 ? "HOJE" : d.slice(8)}</span>
                <span className="text-[10px] opacity-70">{d.slice(5, 7)}/{d.slice(2, 4)}</span>
              </button>
            ))}
          </div>
          <div className="mt-5 min-h-40">
            {loadingSlots || (!slots && !slotError) ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-busy="true" aria-label="Carregando horários">
                {Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-steel/60" />)}
              </div>
            ) : slotError ? (
              <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-300">{slotError}</p>
            ) : visibleSlots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-steel p-6 text-center text-sm text-smoke">
                Nenhum horário livre neste dia. Tente outra data{barberId ? " ou escolha \"Qualquer profissional\"" : ""}.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="listbox" aria-label="Horário">
                {visibleSlots.map((s) => (
                  <button key={s.barber_id + s.starts_at} role="option" aria-selected={slot?.starts_at === s.starts_at}
                    onClick={() => { setSlot(s); go(3); }}
                    className={cn("h-12 rounded-xl border text-sm font-semibold transition",
                      slot?.starts_at === s.starts_at ? "border-gold bg-gold text-ink" : "border-white/5 bg-graphite hover:border-gold/50")}>
                    {fmtTime(s.starts_at)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. Dados */}
      {step === 3 && (
        <section aria-labelledby="h-dados" className="space-y-4">
          <h1 id="h-dados" className="font-display text-4xl uppercase">Seus dados</h1>
          <Field label="Nome e sobrenome">
            <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Seu nome completo" maxLength={100} />
          </Field>
          <Field label="Celular (WhatsApp)" hint="Usaremos para avisar sobre a aprovação do horário.">
            <Input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} inputMode="tel" autoComplete="tel-national" placeholder="(00) 00000-0000" />
          </Field>
          <Field label="Observação (opcional)">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Algo que o profissional deve saber?" />
          </Field>
          <Button size="lg" className="w-full" disabled={!dataValid} onClick={() => go(4)}>Continuar</Button>
          {!dataValid && (name || phone) && <p className="text-xs text-smoke">Informe nome e sobrenome e um celular com DDD.</p>}
        </section>
      )}

      {/* 5. Pagamento */}
      {step === 4 && service && (
        <section aria-labelledby="h-pag" className="space-y-4">
          <h1 id="h-pag" className="font-display text-4xl uppercase">Pagamento</h1>
          <p className="text-sm text-smoke">Escolha como prefere pagar. Nenhum valor é cobrado agora pelo site.</p>
          <div className="grid gap-2" role="radiogroup">
            {methods.map((m) => (
              <button key={m} role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
                className={cn("flex items-center justify-between rounded-xl border bg-graphite/70 px-4 py-3.5 text-left", method === m ? "border-gold" : "border-white/5")}>
                <span>
                  <span className="font-semibold">{PAYMENT_METHOD_LABEL[m]}</span>
                  <span className="block text-xs text-smoke">{m === "pix" ? "Pague agora pela chave PIX e envie o comprovante" : "Pague na barbearia, no dia do atendimento"}</span>
                </span>
                {method === m && <Check className="size-5 text-gold" />}
              </button>
            ))}
          </div>
          {method === "pix" && props.pix && (
            <p className="rounded-xl border border-gold/20 bg-gold/5 p-4 text-sm text-bone/85">
              Depois de enviar a solicitação você verá a chave PIX{props.pix.receiver ? ` (recebedor: ${props.pix.receiver})` : ""} e poderá enviar o comprovante. O pagamento é conferido manualmente pela barbearia.
            </p>
          )}
          <div className="rounded-xl border border-white/5 bg-graphite/70 p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Tag className="size-4 text-gold" /> Cupom de desconto</p>
            {coupon ? (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <span className="font-semibold text-gold-light">{coupon.code}</span>
                  {coupon.description && <span className="block text-xs text-smoke">{coupon.description}</span>}
                  <span className="block text-xs text-smoke">Desconto de {money(coupon.discount_cents)}: você paga {money(coupon.final_cents)}</span>
                </span>
                <button onClick={() => { setCoupon(null); setCouponInput(""); }} aria-label="Remover cupom" className="p-1 text-smoke hover:text-bone"><X className="size-4" /></button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="Opcional"
                  aria-label="Código do cupom" maxLength={30} autoCapitalize="characters" />
                <Button variant="outline" onClick={applyCoupon} disabled={checkingCoupon || couponInput.trim().length < 3}>
                  {checkingCoupon ? <Loader2 className="size-4 animate-spin" /> : "Aplicar"}
                </Button>
              </div>
            )}
            {couponError && <p className="mt-2 text-xs text-red-300" role="alert">{couponError}</p>}
          </div>
          <Button size="lg" className="w-full" disabled={!method} onClick={() => go(5)}>Revisar</Button>
        </section>
      )}

      {/* 6. Revisão */}
      {step === 5 && service && slot && method && (
        <section aria-labelledby="h-rev" className="space-y-4">
          <h1 id="h-rev" className="font-display text-4xl uppercase">Confira</h1>
          <dl className="divide-y divide-white/5 rounded-2xl border border-white/5 bg-graphite/70">
            {[
              ["Serviço", `${service.name} · ${service.duration_minutes} min`],
              ["Profissional", barberId ? barberName(barberId) : "Qualquer profissional disponível"],
              ["Data", fmtDateLong(slot.starts_at)],
              ["Horário", fmtTime(slot.starts_at)],
              ["Nome", name],
              ["Celular", phone],
              ["Pagamento", PAYMENT_METHOD_LABEL[method]],
              ...(coupon
                ? [["Valor", money(coupon.original_cents)], [`Cupom ${coupon.code}`, `− ${money(coupon.discount_cents)}`], ["Total", money(coupon.final_cents)]]
                : [["Valor", money(service.price_cents)]]),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-4 py-3 text-sm">
                <dt className="text-smoke">{k}</dt><dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="rounded-xl bg-amber-500/10 p-4 text-sm text-amber-200">
            Sua solicitação será analisada pela barbearia. O horário só fica garantido depois da <strong>aprovação</strong>.
            {props.holdMinutes > 0 && ` Reservamos este horário para você por até ${props.holdMinutes >= 60 ? `${Math.round(props.holdMinutes / 60)}h` : `${props.holdMinutes} min`} enquanto analisamos.`}
          </p>
          <Turnstile action="agendar" onToken={setCaptcha} resetSignal={captchaReset} />
          <Button size="lg" className="w-full" onClick={submit} disabled={submitting}>
            {submitting ? <><Loader2 className="size-5 animate-spin" /> Enviando…</> : "Enviar solicitação"}
          </Button>
        </section>
      )}
    </div>
  );
}
