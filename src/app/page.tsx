import { Fragment } from "react";
import type { Metadata } from "next";
import { ArrowRight, CalendarCheck, Clock, MapPin, Navigation, Phone, Scissors, ShieldCheck, Star, Users } from "lucide-react";
import { SiteHeader, type NavLink } from "@/components/site/header";
import { Section } from "@/components/site/section";
import { Gallery } from "@/components/site/gallery";
import { Carousel } from "@/components/site/carousel";
import { Marquee } from "@/components/site/marquee";
import { InstagramIcon, WhatsAppIcon } from "@/components/site/icons";
import { ButtonLink } from "@/components/ui/button";
import { getPublicData } from "@/lib/public-data";
import { mediaUrl } from "@/lib/storage";
import { PAYMENT_METHOD_LABEL, money, waLink } from "@/lib/format";
import { SetupNotice } from "@/components/site/setup-notice";
import type { HomeSection } from "@/lib/types";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const s = data?.settings;
  const description = s?.seo_description ?? "Cortes, barba e coloração com os profissionais da Barbearia dos Mano. Agende online.";
  const image = mediaUrl(s?.hero_image_path);
  return { description, openGraph: { description, images: image ? [image] : undefined } };
}

const decimal = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const shortMoney = (cents: number) => money(cents).replace(",00", "");

function Stars({ value, className = "size-4" }: { value: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5 text-gold" aria-hidden>
      {Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`${className} ${i < Math.round(value) ? "fill-current" : "opacity-30"}`} />)}
    </span>
  );
}

export default async function Home() {
  const data = await getPublicData();
  if (!data) return <SetupNotice />;
  const { settings: s, barbers, services, gallery, reviews } = data;
  // Seções ligadas/desligadas no painel (ausente = visível)
  const show = (k: HomeSection) => s.home_sections?.[k] !== false;
  const ctaBg = mediaUrl(s.cta_background_path);
  const isExternal = (h: string) => /^https?:/i.test(h);
  const heroUrl = mediaUrl(s.hero_image_path);
  const aboutUrl = mediaUrl(s.about_image_path);
  const wa = s.whatsapp_phone ? waLink(s.whatsapp_phone, `Olá! Vim pelo site da ${s.name}.`) : null;
  const waBooking = s.whatsapp_phone ? waLink(s.whatsapp_phone, `Olá! Quero agendar um horário na ${s.name}.`) : null;
  const serviceName = new Map(services.map((x) => [x.id, x.name]));
  const minPrice = services.length ? Math.min(...services.map((x) => x.price_cents)) : null;

  // Nota média: somente das avaliações reais publicadas no painel
  const rated = reviews.filter((r) => r.rating);
  const avgRating = rated.length ? rated.reduce((t, r) => t + r.rating!, 0) / rated.length : null;

  // Diferenciais: os do painel; sem eles, só fatos verdadeiros do próprio sistema
  const payments = s.accepted_payment_methods.map((m) => PAYMENT_METHOD_LABEL[m]).filter(Boolean);
  const differentials = s.differentials.length ? s.differentials : [
    { title: "Agende pelo celular", text: "Escolha serviço, profissional, dia e horário em poucos toques, a qualquer hora." },
    { title: "Você escolhe quem atende", text: "Cada profissional tem agenda própria e suas especialidades." },
    { title: "Horário confirmado", text: "A barbearia confere cada pedido e confirma seu horário." },
    ...(payments.length ? [{ title: "Pague como preferir", text: payments.join(", ") + "." }] : []),
  ];

  // Prova social: números reais
  const stats = [
    ...(avgRating !== null ? [{ value: decimal(avgRating), label: "nota média dos clientes" }] : []),
    ...(reviews.length ? [{ value: String(reviews.length), label: reviews.length === 1 ? "avaliação publicada" : "avaliações publicadas" }] : []),
    ...(barbers.length ? [{ value: String(barbers.length), label: barbers.length === 1 ? "profissional" : "profissionais" }] : []),
    ...(services.length ? [{ value: String(services.length), label: "serviços" }] : []),
    ...(minPrice !== null ? [{ value: shortMoney(minPrice), label: "a partir de" }] : []),
  ].slice(0, 4);

  // Rotas para o endereço
  const place = [s.address_line, s.city].filter(Boolean).join(", ");
  const q = encodeURIComponent(place);
  const routes = place ? [
    { label: "Google Maps", href: s.maps_url || `https://www.google.com/maps/search/?api=1&query=${q}` },
    { label: "Waze", href: `https://waze.com/ul?q=${q}&navigate=yes` },
    { label: "Apple Maps", href: `https://maps.apple.com/?q=${q}` },
  ] : [];

  const links: NavLink[] = [
    ...(show("diferenciais") ? [{ href: "#diferenciais", label: "Diferenciais" }] : []),
    ...(barbers.length && show("equipe") ? [{ href: "#equipe", label: "Equipe" }] : []),
    ...(services.length && show("servicos") ? [{ href: "#servicos", label: "Serviços" }] : []),
    ...(gallery.length && show("galeria") ? [{ href: "#galeria", label: "Galeria" }] : []),
    ...((reviews.length || s.google_reviews_url) && show("avaliacoes") ? [{ href: "#avaliacoes", label: "Avaliações" }] : []),
    ...(show("contato") ? [{ href: "#contato", label: "Contato" }] : []),
  ];
  // Botões do topo: textos e links definidos no painel (com padrões seguros)
  const mainCta = { label: s.hero_cta_label || "Agendar meu horário", href: s.hero_cta_href || "/agendar" };
  const secondCta = s.hero_secondary_label || s.hero_secondary_href
    ? { label: s.hero_secondary_label || "Saiba mais", href: s.hero_secondary_href || "#servicos", wa: false }
    : waBooking ? { label: "Chamar no WhatsApp", href: waBooking, wa: true }
    : services.length > 0 ? { label: "Ver serviços e preços", href: "#servicos", wa: false } : null;
  const socials = [
    s.instagram_url && { label: "Instagram", href: s.instagram_url },
    s.facebook_url && { label: "Facebook", href: s.facebook_url },
    s.tiktok_url && { label: "TikTok", href: s.tiktok_url },
  ].filter(Boolean) as { label: string; href: string }[];

  const jsonLd = {
    "@context": "https://schema.org", "@type": "BarberShop", name: s.name,
    ...(s.address_line && { address: { "@type": "PostalAddress", streetAddress: s.address_line, addressLocality: s.city ?? undefined, addressCountry: "BR" } }),
    ...(s.whatsapp_phone && { telephone: `+${s.whatsapp_phone}` }),
    ...(heroUrl && { image: heroUrl }),
    ...((s.instagram_url || s.facebook_url || s.tiktok_url) && { sameAs: [s.instagram_url, s.facebook_url, s.tiktok_url].filter(Boolean) }),
    ...(minPrice !== null && { priceRange: `A partir de ${shortMoney(minPrice)}` }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader name={s.name} logoUrl={mediaUrl(s.logo_path)} links={links} whatsapp={wa} />
      <main>
        {/* HERO */}
        <section className="relative isolate flex min-h-[100svh] items-end overflow-hidden px-5 pb-28 pt-28 md:items-center md:pb-24">
          {heroUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={heroUrl} alt="" className="absolute inset-0 -z-20 size-full object-cover" fetchPriority="high" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/70 to-ink/30" />
            </>
          ) : (
            <div className="absolute inset-0 -z-10 bg-grain">
              <div className="absolute -right-24 top-0 h-full w-1/2 barber-stripes opacity-60 [mask-image:linear-gradient(to_left,black,transparent)]" />
            </div>
          )}
          <div className="mx-auto w-full max-w-6xl animate-fade-up">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-ink/40 px-3 py-1 text-xs uppercase tracking-[0.25em] text-gold-light backdrop-blur">
              <Scissors className="size-3.5" /> {s.tagline ?? s.name}
            </p>
            <h1 className="max-w-4xl font-display text-[3.4rem] uppercase leading-[0.88] tracking-wide sm:text-7xl md:text-[7.5rem]">
              {s.headline ?? <>Seu estilo no <span className="text-gold-gradient">padrão dos Mano</span></>}
            </h1>
            <p className="mt-6 max-w-xl text-base text-bone/80 md:text-lg">
              {s.subheadline ?? "Corte, barba e coloração feitos com cuidado por quem entende do assunto. Escolha o profissional, o horário e garanta sua cadeira em poucos toques."}
            </p>
            {avgRating !== null && (
              <a href="#avaliacoes" className="mt-6 inline-flex items-center gap-3 text-sm text-bone/85 hover:text-bone">
                <Stars value={avgRating} />
                <span><strong className="text-bone">{decimal(avgRating)}</strong> · {rated.length} {rated.length === 1 ? "avaliação" : "avaliações"} de clientes</span>
              </a>
            )}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={mainCta.href} size="lg" {...(isExternal(mainCta.href) ? { target: "_blank", rel: "noopener" } : {})}><CalendarCheck className="size-5" /> {mainCta.label}</ButtonLink>
              {secondCta && (
                <ButtonLink href={secondCta.href} variant="outline" size="lg" {...(isExternal(secondCta.href) ? { target: "_blank", rel: "noopener" } : {})}>
                  {secondCta.wa && <WhatsAppIcon className="size-5" />} {secondCta.label}
                </ButtonLink>
              )}
            </div>
          </div>
        </section>

        {/* FAIXA DE SERVIÇOS */}
        {show("faixa") && <Marquee items={services.map((x) => x.name)} />}

        {/* DIFERENCIAIS */}
        {show("diferenciais") && <Section id="diferenciais" eyebrow="Por que a gente" title="Feito do jeito certo">
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {differentials.slice(0, 4).map((d, i) => (
              <li key={d.title} className="group relative flex gap-5 overflow-hidden rounded-2xl border border-white/5 bg-graphite/60 p-5 transition hover:border-gold/40 sm:block sm:p-6">
                <span className="font-display text-5xl leading-none text-gold/25 transition group-hover:text-gold/50 sm:text-6xl">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="font-display text-2xl uppercase tracking-wide sm:mt-4">{d.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-smoke sm:mt-2">{d.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>}

        {/* SOBRE */}
        {show("sobre") && (s.about_text || s.history_text || aboutUrl) && (
          <Section id="sobre" eyebrow="A barbearia" title={s.name} className="bg-coal">
            <div className="grid gap-10 md:grid-cols-2 md:items-center">
              <div className="space-y-5 leading-relaxed text-bone/80">
                {s.about_text && <p className="text-lg text-bone">{s.about_text}</p>}
                {s.history_text && <p className="whitespace-pre-line">{s.history_text}</p>}
                <ButtonLink href="/agendar" variant="outline">Agendar uma visita <ArrowRight className="size-4" /></ButtonLink>
              </div>
              {aboutUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={aboutUrl} alt={`Ambiente da ${s.name}`} loading="lazy" className="aspect-[4/5] w-full rounded-2xl object-cover" />
              )}
            </div>
          </Section>
        )}

        {/* EQUIPE */}
        {show("equipe") && barbers.length > 0 && (
          <Section id="equipe" eyebrow="Profissionais" title="Quem vai cuidar de você">
            <Carousel label="Profissionais" itemClassName="w-[80%] sm:w-[46%] md:w-[calc((100%-2rem)/3)]">
              {barbers.map((b) => {
                const photo = mediaUrl(b.photo_path);
                return (
                  <article key={b.id} className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/5 bg-graphite">
                    <div className="relative aspect-[4/5] bg-steel">
                      {photo
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={photo} alt={b.name} loading="lazy" className="size-full object-cover" />
                        : <div className="grid size-full place-items-center bg-grain font-display text-8xl text-gold/50">{b.name.slice(0, 1)}</div>}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-graphite to-transparent p-4 pt-16">
                        <h3 className="font-display text-3xl uppercase tracking-wide">{b.name}</h3>
                        {b.specialties.length > 0 && <p className="text-xs uppercase tracking-widest text-gold-light">{b.specialties.slice(0, 3).join(" · ")}</p>}
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col gap-3 p-4 pt-2">
                      {b.bio && (
                        <p className="relative rounded-xl bg-steel/60 p-3 text-sm italic text-bone/80 before:absolute before:-top-1.5 before:left-5 before:size-3 before:rotate-45 before:bg-steel/60">
                          {b.bio}
                        </p>
                      )}
                      {b.service_ids.length > 0 && (
                        <p className="text-xs text-smoke">Faz: {b.service_ids.map((id) => serviceName.get(id)).filter(Boolean).join(", ")}</p>
                      )}
                      {/* Fotos de trabalho do profissional (galeria do painel) */}
                      {gallery.some((g) => g.barber_id === b.id) && (
                        <ul className="grid grid-cols-3 gap-1.5" aria-label={`Trabalhos de ${b.name}`}>
                          {gallery.filter((g) => g.barber_id === b.id).slice(0, 3).map((g) => (
                            <li key={g.id}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={mediaUrl(g.image_path)!} alt={g.caption ?? `Trabalho de ${b.name}`} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                            </li>
                          ))}
                        </ul>
                      )}
                      <ButtonLink href={`/agendar?profissional=${b.id}`} variant="outline" size="sm" className="mt-auto w-full">Agendar com {b.name}</ButtonLink>
                    </div>
                  </article>
                );
              })}
            </Carousel>
          </Section>
        )}

        {/* SERVIÇOS E PREÇOS */}
        {show("servicos") && services.length > 0 && (
          <Section id="servicos" eyebrow="Serviços e preços" title="Escolha o seu" className="bg-coal">
            <ul className="grid gap-x-12 md:grid-cols-2">
              {services.map((sv) => {
                const pros = barbers.filter((b) => b.service_ids.includes(sv.id)).map((b) => b.name);
                const img = mediaUrl(sv.image_path);
                return (
                  <li key={sv.id} className="border-b border-white/5">
                    <a href={`/agendar?servico=${sv.id}`} className="group flex items-center gap-4 py-5">
                      {img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-3">
                          <h3 className="font-display text-2xl uppercase tracking-wide transition group-hover:text-gold-light">{sv.name}</h3>
                          <span className="mb-1.5 flex-1 border-b border-dotted border-white/15" aria-hidden />
                          <span className="shrink-0 font-display text-2xl text-gold-light">{money(sv.price_cents)}</span>
                        </div>
                        {sv.description && <p className="mt-1 text-sm text-smoke">{sv.description}</p>}
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-smoke">
                          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" /> {sv.duration_minutes} min</span>
                          {pros.length > 0 && pros.length < barbers.length && <span className="inline-flex items-center gap-1"><Users className="size-3.5" /> {pros.join(", ")}</span>}
                          <span className="ml-auto inline-flex items-center gap-1 text-gold-light opacity-0 transition group-hover:opacity-100">Agendar <ArrowRight className="size-3.5" /></span>
                        </p>
                      </div>
                    </a>
                  </li>
                );
              })}
            </ul>
            <p className="mt-6 text-xs text-smoke">Valores por atendimento. O horário só fica garantido após a confirmação da barbearia.</p>
          </Section>
        )}

        {/* PROVA SOCIAL */}
        {show("numeros") && stats.length >= 2 && (
          <section className="relative overflow-hidden border-y border-gold/20 bg-grain px-5 py-16" aria-label="Números da barbearia">
            <div className="absolute inset-0 -z-10 barber-stripes opacity-20" />
            <dl className="mx-auto flex max-w-6xl flex-wrap justify-center gap-x-8 gap-y-10 md:justify-around">
              {stats.map((st) => (
                <div key={st.label} className="flex min-w-[40%] flex-col-reverse text-center md:min-w-0">
                  <dt className="mt-1 text-xs uppercase tracking-[0.2em] text-smoke">{st.label}</dt>
                  <dd className="font-display text-5xl text-gold-gradient md:text-7xl">{st.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* GALERIA */}
        {show("galeria") && gallery.length > 0 && (
          <Section id="galeria" eyebrow="Galeria" title="Trabalhos reais">
            <Gallery images={gallery.map((g) => ({ id: g.id, url: mediaUrl(g.image_path)!, caption: g.caption, description: g.description }))} />
            {s.instagram_url && (
              <div className="mt-8">
                <ButtonLink href={s.instagram_url} variant="outline" target="_blank" rel="noopener"><InstagramIcon className="size-4" /> Ver mais no Instagram</ButtonLink>
              </div>
            )}
          </Section>
        )}

        {/* AVALIAÇÕES */}
        {show("avaliacoes") && (reviews.length > 0 || s.google_reviews_url) && (
          <Section id="avaliacoes" eyebrow="Avaliações" title="Quem cortou, recomenda" className="bg-coal">
            {avgRating !== null && (
              <div className="-mt-4 mb-8 flex flex-wrap items-center gap-3 text-sm">
                <span className="font-display text-4xl text-gold-light">{decimal(avgRating)}</span>
                <Stars value={avgRating} className="size-5" />
                <span className="text-smoke">{rated.length} {rated.length === 1 ? "avaliação" : "avaliações"}</span>
                {s.google_reviews_url && (
                  <a href={s.google_reviews_url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-gold-light hover:underline">
                    Ver no Google <ArrowRight className="size-4" />
                  </a>
                )}
              </div>
            )}
            {reviews.length > 0 && (
              <Carousel label="Avaliações de clientes" itemClassName="w-[85%] sm:w-[60%] md:w-[calc((100%-2rem)/3)]">
                {reviews.map((r) => (
                  <figure key={r.id} className="flex h-full flex-col rounded-2xl border border-white/5 bg-graphite/60 p-6">
                    {r.rating && <span aria-label={`${r.rating} de 5 estrelas`}><Stars value={r.rating} /></span>}
                    <blockquote className="mt-4 flex-1 leading-relaxed text-bone/85">“{r.body}”</blockquote>
                    <figcaption className="mt-5 flex items-center gap-3 text-xs text-smoke">
                      <span className="grid size-9 place-items-center rounded-full bg-gold/15 font-display text-lg text-gold-light">{r.author_name.slice(0, 1)}</span>
                      <span><span className="block font-semibold text-bone">{r.author_name}</span>
                        {r.source_url ? <a href={r.source_url} target="_blank" rel="noopener" className="underline">{r.source}</a> : r.source}</span>
                    </figcaption>
                  </figure>
                ))}
              </Carousel>
            )}
            {s.google_reviews_url && avgRating === null && (
              <div className="mt-8"><ButtonLink href={s.google_reviews_url} variant="outline" target="_blank" rel="noopener"><Star className="size-4" /> Ver as avaliações no Google</ButtonLink></div>
            )}
          </Section>
        )}

        {/* CTA */}
        {show("chamada") && <section className="relative isolate overflow-hidden bg-grain px-5 py-24 text-center">
          {ctaBg ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ctaBg} alt="" loading="lazy" className="absolute inset-0 -z-20 size-full object-cover" />
              <div className="absolute inset-0 -z-10 bg-ink/80" />
            </>
          ) : <div className="absolute inset-0 -z-10 barber-stripes opacity-30" />}
          <ShieldCheck className="mx-auto size-10 text-gold" aria-hidden />
          <h2 className="mx-auto mt-4 max-w-3xl font-display text-5xl uppercase leading-none md:text-7xl">
            {s.cta_title ?? <>Sua cadeira está <span className="text-gold-gradient">esperando</span></>}
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-bone/75">{s.cta_text ?? "Escolha o serviço, o profissional e o horário. Leva menos de um minuto."}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/agendar" size="lg"><CalendarCheck className="size-5" /> Agendar meu horário</ButtonLink>
            {waBooking && <ButtonLink href={waBooking} variant="subtle" size="lg" target="_blank" rel="noopener"><WhatsAppIcon className="size-5 text-emerald-400" /> Prefiro o WhatsApp</ButtonLink>}
          </div>
        </section>}

        {/* LOCALIZAÇÃO E CONTATO */}
        {show("contato") && <Section id="contato" eyebrow="Onde estamos" title="Venha nos visitar" className="bg-coal">
          <div className="grid gap-8 md:grid-cols-2">
            <div className="space-y-8">
              {place && (
                <div className="flex gap-3">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-gold" />
                  <div>
                    <p className="font-semibold">{s.address_line}</p>
                    {s.city && <p className="text-sm text-smoke">{s.city}</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {routes.map((r) => (
                        <a key={r.label} href={r.href} target="_blank" rel="noopener"
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/10 px-4 text-sm text-bone/85 md:min-h-9 md:px-3 md:text-xs transition hover:border-gold/50 hover:text-gold-light">
                          <Navigation className="size-3.5" /> {r.label}
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {s.opening_hours.length > 0 && (
                <div className="flex gap-3">
                  <Clock className="mt-0.5 size-5 shrink-0 text-gold" />
                  <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                    {s.opening_hours.map((h, i) => (<Fragment key={i}><dt className="text-smoke">{h.label}</dt><dd>{h.value}</dd></Fragment>))}
                  </dl>
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                {wa && <ButtonLink href={wa} variant="subtle" target="_blank" rel="noopener"><WhatsAppIcon className="size-4 text-emerald-400" /> WhatsApp</ButtonLink>}
                {s.whatsapp_phone && <ButtonLink href={`tel:+${s.whatsapp_phone}`} variant="subtle"><Phone className="size-4 text-gold-light" /> Ligar</ButtonLink>}
                {s.instagram_url && <ButtonLink href={s.instagram_url} variant="subtle" target="_blank" rel="noopener"><InstagramIcon className="size-4 text-gold-light" /> Instagram</ButtonLink>}
                {s.facebook_url && <ButtonLink href={s.facebook_url} variant="subtle" target="_blank" rel="noopener">Facebook</ButtonLink>}
                {s.tiktok_url && <ButtonLink href={s.tiktok_url} variant="subtle" target="_blank" rel="noopener">TikTok</ButtonLink>}
              </div>
            </div>
            {s.maps_embed_url ? (
              <iframe src={s.maps_embed_url} title={`Mapa da ${s.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                className="h-72 w-full rounded-2xl border border-white/5 grayscale invert-[0.9] md:h-full desk:min-h-80" />
            ) : null}
          </div>
        </Section>}
      </main>

      <footer className="border-t border-white/5 px-5 pb-28 pt-12 text-sm text-smoke md:pb-12">
        <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <p className="font-display text-2xl uppercase tracking-wider text-bone">{s.name}</p>
            {s.tagline && <p className="mt-1">{s.tagline}</p>}
            {socials.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-x-4" aria-label="Redes sociais">
                {socials.map((l) => <li key={l.label}><a href={l.href} target="_blank" rel="noopener" className="flex min-h-11 items-center hover:text-bone desk:min-h-8">{l.label}</a></li>)}
              </ul>
            )}
          </div>
          <nav aria-label="Rodapé" className="flex flex-col md:gap-1">
            {links.map((l) => <a key={l.href} href={l.href} className="flex min-h-11 items-center hover:text-bone desk:min-h-8">{l.label}</a>)}
          </nav>
          <div className="flex flex-col md:gap-1">
            <a href="/agendar" className="flex min-h-11 items-center text-gold-light hover:underline desk:min-h-8">Agendar horário</a>
            <a href="/minha-conta" className="flex min-h-11 items-center hover:text-bone desk:min-h-8">Minha conta</a>
            {(s.external_links ?? []).map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noopener" className="flex min-h-11 items-center hover:text-bone desk:min-h-8">{l.label}</a>
            ))}
            <a href="/admin" className="flex min-h-11 items-center hover:text-bone desk:min-h-8">Área da equipe</a>
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-6xl border-t border-white/5 pt-6 text-xs">© {new Date().getFullYear()} {s.name}. Todos os direitos reservados.</p>
      </footer>

      {/* WhatsApp flutuante (computador) */}
      {wa && (
        <a href={wa} target="_blank" rel="noopener" aria-label="Falar no WhatsApp"
          className="fixed bottom-6 right-6 z-30 hidden size-14 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_10px_30px_-6px_rgba(16,185,129,0.6)] transition hover:scale-105 md:grid">
          <WhatsAppIcon className="size-7" />
        </a>
      )}

      {/* CTA fixo no celular */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-white/10 bg-ink/95 p-3 backdrop-blur md:hidden">
        <ButtonLink href="/agendar" className="flex-1" size="lg"><CalendarCheck className="size-5" /> Agendar</ButtonLink>
        {wa && <ButtonLink href={wa} variant="subtle" size="lg" aria-label="Falar no WhatsApp" target="_blank" rel="noopener"><WhatsAppIcon className="size-5 text-emerald-400" /></ButtonLink>}
      </div>
    </>
  );
}
