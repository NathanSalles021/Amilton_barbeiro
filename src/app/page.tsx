import { Fragment } from "react";
import type { Metadata } from "next";
import { CalendarCheck, Clock, MapPin, Scissors, ShieldCheck, Star, Users } from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { Section } from "@/components/site/section";
import { Gallery } from "@/components/site/gallery";
import { InstagramIcon, WhatsAppIcon } from "@/components/site/icons";
import { ButtonLink } from "@/components/ui/button";
import { getPublicData } from "@/lib/public-data";
import { mediaUrl } from "@/lib/storage";
import { money, waLink } from "@/lib/format";
import { SetupNotice } from "@/components/site/setup-notice";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublicData();
  const s = data?.settings;
  const description = s?.seo_description ?? "Cortes, barba e coloração com os profissionais da Barbearia dos Mano. Agende online.";
  const image = mediaUrl(s?.hero_image_path);
  return { description, openGraph: { description, images: image ? [image] : undefined } };
}

export default async function Home() {
  const data = await getPublicData();
  if (!data) return <SetupNotice />;
  const { settings: s, barbers, services, gallery, reviews } = data;
  const heroUrl = mediaUrl(s.hero_image_path);
  const aboutUrl = mediaUrl(s.about_image_path);
  const wa = s.whatsapp_phone ? waLink(s.whatsapp_phone, `Olá! Vim pelo site da ${s.name}.`) : null;
  const serviceName = new Map(services.map((x) => [x.id, x.name]));
  const minPrice = services.length ? Math.min(...services.map((x) => x.price_cents)) : null;

  const jsonLd = {
    "@context": "https://schema.org", "@type": "BarberShop", name: s.name,
    ...(s.address_line && { address: { "@type": "PostalAddress", streetAddress: s.address_line, addressLocality: s.city ?? undefined, addressCountry: "BR" } }),
    ...(s.whatsapp_phone && { telephone: `+${s.whatsapp_phone}` }),
    ...(heroUrl && { image: heroUrl }),
    ...(s.instagram_url && { sameAs: [s.instagram_url] }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader name={s.name} logoUrl={mediaUrl(s.logo_path)} />
      <main>
        {/* HERO */}
        <section className="relative isolate flex min-h-[100svh] items-center overflow-hidden px-5 pb-28 pt-24 md:pb-24">
          {heroUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={heroUrl} alt="" className="absolute inset-0 -z-20 size-full object-cover" fetchPriority="high" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/75 to-ink/30" />
            </>
          ) : (
            <div className="absolute inset-0 -z-10 bg-grain">
              <div className="absolute -right-24 top-0 h-full w-1/2 barber-stripes opacity-60 [mask-image:linear-gradient(to_left,black,transparent)]" />
            </div>
          )}
          <div className="mx-auto w-full max-w-6xl animate-fade-up">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-ink/40 px-3 py-1 text-xs uppercase tracking-[0.25em] text-gold-light backdrop-blur">
              <Scissors className="size-3.5" /> {s.tagline ?? s.name}
            </p>
            <h1 className="max-w-3xl font-display text-[3.4rem] uppercase leading-[0.9] tracking-wide sm:text-7xl md:text-8xl">
              {s.headline ?? <>Seu estilo no <span className="text-gold-gradient">padrão dos Mano</span></>}
            </h1>
            <p className="mt-5 max-w-xl text-base text-bone/80 md:text-lg">
              {s.subheadline ?? "Corte, barba e coloração feitos com cuidado por quem entende do assunto. Escolha o profissional, o horário e garanta sua cadeira em poucos toques."}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/agendar" size="lg"><CalendarCheck className="size-5" /> Agendar meu horário</ButtonLink>
              <ButtonLink href="#sobre" variant="outline" size="lg">Conhecer a barbearia</ButtonLink>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6 text-sm">
              <div><dt className="text-smoke">Profissionais</dt><dd className="font-display text-3xl text-gold-light">{barbers.length}</dd></div>
              <div><dt className="text-smoke">Serviços</dt><dd className="font-display text-3xl text-gold-light">{services.length}</dd></div>
              {minPrice !== null && <div><dt className="text-smoke">A partir de</dt><dd className="font-display text-3xl text-gold-light">{money(minPrice).replace(",00", "")}</dd></div>}
            </dl>
          </div>
        </section>

        {/* SOBRE */}
        <Section id="sobre" eyebrow="A barbearia" title={s.name}>
          <div className="grid gap-10 md:grid-cols-2 md:items-center">
            <div className="space-y-5 text-bone/80 leading-relaxed">
              {s.about_text && <p className="text-lg text-bone">{s.about_text}</p>}
              {s.history_text && <p className="whitespace-pre-line">{s.history_text}</p>}
              {!s.about_text && !s.history_text && (
                <p>Uma barbearia feita por uma equipe de profissionais, cada um com sua agenda e especialidades. Escolha com quem quer cortar e agende direto pelo site.</p>
              )}
              <ul className="grid gap-3 pt-2 sm:grid-cols-2">
                {(s.differentials.length ? s.differentials : [
                  { title: "Agendamento online", text: "Escolha serviço, profissional e horário pelo celular." },
                  { title: "Equipe completa", text: "Cada profissional com agenda própria e suas especialidades." },
                ]).map((d) => (
                  <li key={d.title} className="rounded-xl border border-white/5 bg-graphite/60 p-4">
                    <p className="font-semibold text-gold-light">{d.title}</p>
                    <p className="mt-1 text-sm text-smoke">{d.text}</p>
                  </li>
                ))}
              </ul>
            </div>
            {aboutUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={aboutUrl} alt={`Ambiente da ${s.name}`} loading="lazy" className="aspect-[4/5] w-full rounded-2xl object-cover" />
            ) : (
              <div className="hidden aspect-[4/5] place-items-center rounded-2xl border border-gold/20 bg-graphite barber-stripes md:grid">
                <Scissors className="size-20 text-gold/60" aria-hidden />
              </div>
            )}
          </div>
        </Section>

        {/* EQUIPE */}
        {barbers.length > 0 && (
          <Section id="equipe" eyebrow="Profissionais" title="Quem vai cuidar de você" className="bg-coal">
            <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-2 no-scrollbar md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
              {barbers.map((b) => {
                const photo = mediaUrl(b.photo_path);
                return (
                  <article key={b.id} className="w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl border border-white/5 bg-graphite md:w-auto">
                    <div className="relative aspect-[4/5] bg-steel">
                      {photo
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={photo} alt={b.name} loading="lazy" className="size-full object-cover" />
                        : <div className="grid size-full place-items-center bg-grain font-display text-8xl text-gold/50">{b.name.slice(0, 1)}</div>}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-graphite to-transparent p-4 pt-16">
                        <h3 className="font-display text-3xl uppercase tracking-wide">{b.name}</h3>
                      </div>
                    </div>
                    <div className="space-y-3 p-4 pt-1">
                      {b.bio && <p className="text-sm text-bone/75">{b.bio}</p>}
                      {b.specialties.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {b.specialties.map((sp) => <span key={sp} className="rounded-full bg-gold/10 px-2.5 py-0.5 text-xs text-gold-light">{sp}</span>)}
                        </div>
                      )}
                      {b.service_ids.length > 0 && (
                        <p className="text-xs text-smoke">Serviços: {b.service_ids.map((id) => serviceName.get(id)).filter(Boolean).join(", ")}</p>
                      )}
                      <ButtonLink href={`/agendar?profissional=${b.id}`} variant="outline" size="sm" className="w-full">Agendar com {b.name}</ButtonLink>
                    </div>
                  </article>
                );
              })}
            </div>
          </Section>
        )}

        {/* SERVIÇOS */}
        {services.length > 0 && (
          <Section id="servicos" eyebrow="Serviços" title="Escolha o seu">
            <ul className="grid gap-3 md:grid-cols-2">
              {services.map((sv) => {
                const pros = barbers.filter((b) => b.service_ids.includes(sv.id)).map((b) => b.name);
                const img = mediaUrl(sv.image_path);
                return (
                  <li key={sv.id}>
                    <a href={`/agendar?servico=${sv.id}`} className="group flex gap-4 rounded-2xl border border-white/5 bg-graphite/60 p-4 transition hover:border-gold/40 hover:bg-graphite">
                      {img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" loading="lazy" className="size-20 shrink-0 rounded-xl object-cover" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="font-semibold text-bone group-hover:text-gold-light">{sv.name}</h3>
                          <span className="shrink-0 font-display text-2xl text-gold-light">{money(sv.price_cents)}</span>
                        </div>
                        {sv.description && <p className="mt-1 text-sm text-smoke">{sv.description}</p>}
                        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-smoke">
                          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" /> {sv.duration_minutes} min</span>
                          {pros.length > 0 && <span className="inline-flex items-center gap-1"><Users className="size-3.5" /> {pros.join(", ")}</span>}
                        </p>
                      </div>
                    </a>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {/* GALERIA */}
        {gallery.length > 0 && (
          <Section id="galeria" eyebrow="Galeria" title="Trabalhos reais" className="bg-coal">
            <Gallery images={gallery.map((g) => ({ id: g.id, url: mediaUrl(g.image_path)!, caption: g.caption }))} />
            {s.instagram_url && (
              <div className="mt-8 text-center">
                <ButtonLink href={s.instagram_url} variant="outline" target="_blank" rel="noopener"><InstagramIcon className="size-4" /> Ver mais no Instagram</ButtonLink>
              </div>
            )}
          </Section>
        )}

        {/* AVALIAÇÕES */}
        {(reviews.length > 0 || s.google_reviews_url) && (
          <Section id="avaliacoes" eyebrow="Avaliações" title="Quem cortou, recomenda">
            {reviews.length > 0 && (
              <div className="grid gap-4 md:grid-cols-3">
                {reviews.map((r) => (
                  <figure key={r.id} className="flex flex-col rounded-2xl border border-white/5 bg-graphite/60 p-5">
                    {r.rating && (
                      <div className="flex gap-0.5 text-gold" aria-label={`${r.rating} de 5 estrelas`}>
                        {Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`size-4 ${i < r.rating! ? "fill-current" : "opacity-30"}`} />)}
                      </div>
                    )}
                    <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-bone/85">“{r.body}”</blockquote>
                    <figcaption className="mt-4 text-xs text-smoke">
                      <span className="font-semibold text-bone">{r.author_name}</span> · {r.source_url ? <a href={r.source_url} target="_blank" rel="noopener" className="underline">{r.source}</a> : r.source}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
            {s.google_reviews_url && (
              <div className="mt-8"><ButtonLink href={s.google_reviews_url} variant="outline" target="_blank" rel="noopener"><Star className="size-4" /> Ver todas as avaliações no Google</ButtonLink></div>
            )}
          </Section>
        )}

        {/* LOCALIZAÇÃO E CONTATO */}
        <Section id="contato" eyebrow="Onde estamos" title="Venha nos visitar" className="bg-coal">
          <div className="grid gap-8 md:grid-cols-2">
            <div className="space-y-6">
              {s.address_line && (
                <div className="flex gap-3">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-gold" />
                  <div>
                    <p className="font-semibold">{s.address_line}</p>
                    {s.city && <p className="text-sm text-smoke">{s.city}</p>}
                    {s.maps_url && <a href={s.maps_url} target="_blank" rel="noopener" className="mt-1 inline-block text-sm text-gold-light underline">Abrir no mapa</a>}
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
                {s.instagram_url && <ButtonLink href={s.instagram_url} variant="subtle" target="_blank" rel="noopener"><InstagramIcon className="size-4 text-gold-light" /> Instagram</ButtonLink>}
              </div>
            </div>
            {s.maps_embed_url ? (
              <iframe src={s.maps_embed_url} title={`Mapa da ${s.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                className="h-72 w-full rounded-2xl border border-white/5 grayscale invert-[0.9] md:h-full" />
            ) : null}
          </div>
        </Section>

        {/* CTA FINAL */}
        <section className="relative overflow-hidden px-5 py-24 text-center bg-grain">
          <div className="absolute inset-0 -z-10 barber-stripes opacity-30" />
          <ShieldCheck className="mx-auto size-10 text-gold" aria-hidden />
          <h2 className="mx-auto mt-4 max-w-3xl font-display text-5xl uppercase leading-none md:text-7xl">
            Sua cadeira está <span className="text-gold-gradient">esperando</span>
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-bone/75">Escolha o serviço, o profissional e o horário. Leva menos de um minuto.</p>
          <ButtonLink href="/agendar" size="lg" className="mt-8"><CalendarCheck className="size-5" /> Agendar meu horário</ButtonLink>
        </section>
      </main>

      <footer className="border-t border-white/5 px-5 pb-28 pt-10 text-sm text-smoke md:pb-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} {s.name}</p>
          <a href="/minha-conta" className="hover:text-bone">Minha conta</a>
          <a href="/admin" className="hover:text-bone">Área da equipe</a>
        </div>
      </footer>

      {/* CTA fixo no celular */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-white/10 bg-ink/95 p-3 backdrop-blur md:hidden">
        <ButtonLink href="/agendar" className="flex-1" size="lg"><CalendarCheck className="size-5" /> Agendar</ButtonLink>
        {wa && <ButtonLink href={wa} variant="subtle" size="lg" aria-label="Falar no WhatsApp" target="_blank" rel="noopener"><WhatsAppIcon className="size-5 text-emerald-400" /></ButtonLink>}
      </div>
    </>
  );
}
