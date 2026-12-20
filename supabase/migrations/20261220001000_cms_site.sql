-- Personalização do site pelo painel (CMS) + preparação da futura conta do proprietário por CPF.
-- Somente ADIÇÕES: nenhuma coluna/tabela existente é removida ou alterada de forma destrutiva.

-- 1) Página inicial: botões, seções, imagem de fundo e redes sociais -------------------------
alter table public.shop_settings
  add column if not exists hero_cta_label        text,
  add column if not exists hero_cta_href         text,
  add column if not exists hero_secondary_label  text,
  add column if not exists hero_secondary_href   text,
  add column if not exists cta_title             text,
  add column if not exists cta_text              text,
  add column if not exists cta_background_path   text,
  add column if not exists facebook_url          text,
  add column if not exists tiktok_url            text,
  -- Links externos do rodapé: [{ "label": "...", "url": "https://..." }]
  add column if not exists external_links        jsonb not null default '[]'::jsonb,
  -- Seções visíveis na página inicial: { "galeria": false, ... } (ausente = visível)
  add column if not exists home_sections         jsonb not null default '{}'::jsonb;

do $$ begin
  alter table public.shop_settings add constraint shop_settings_external_links_array check (jsonb_typeof(external_links) = 'array');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.shop_settings add constraint shop_settings_home_sections_object check (jsonb_typeof(home_sections) = 'object');
exception when duplicate_object then null; end $$;

-- Quem tem só "content.manage" pode alterar também os novos campos de conteúdo
create or replace function public.settings_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  content_cols text[] := array['tagline','headline','subheadline','about_text','history_text','differentials',
    'logo_path','hero_image_path','about_image_path','seo_description','opening_hours','updated_at',
    'hero_cta_label','hero_cta_href','hero_secondary_label','hero_secondary_href',
    'cta_title','cta_text','cta_background_path','home_sections'];
  k text;
begin
  if auth.uid() is null or public.has_perm('settings.manage') then return new; end if;
  for k in select key from jsonb_each(to_jsonb(new)) loop
    if not (k = any (content_cols)) and (to_jsonb(new)->k) is distinct from (to_jsonb(old)->k) then
      raise exception 'FORBIDDEN';
    end if;
  end loop;
  return new;
end $$;

-- 2) Galeria: descrição (a legenda existente passa a ser o título) --------------------------
alter table public.gallery_images add column if not exists description text;

-- 3) Futuro login do proprietário por CPF (fase 2) -------------------------------------------
-- O CPF NUNCA é gravado em texto: só um HMAC-SHA256 calculado no servidor com um segredo
-- (OWNER_CPF_PEPPER) que não fica no banco. Assim, mesmo quem lê o banco não descobre o CPF.
alter table public.profiles add column if not exists cpf_hmac text;
do $$ begin
  alter table public.profiles add constraint profiles_cpf_hmac_key unique (cpf_hmac);
exception when duplicate_object or duplicate_table then null; end $$;

-- Lista de CPFs autorizados a criar a PRIMEIRA conta de proprietário.
-- RLS ligado e nenhuma política: inacessível pela API pública (anon/authenticated);
-- somente o servidor, com a chave secreta, consulta e marca como usado.
create table if not exists public.owner_enrollment (
  cpf_hmac     text primary key,
  note         text,
  claimed_by   uuid references public.profiles(id) on delete set null,
  claimed_at   timestamptz,
  created_at   timestamptz not null default now()
);
alter table public.owner_enrollment enable row level security;
revoke all on public.owner_enrollment from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on public.owner_enrollment from anon, authenticated';
  end if;
end $$;
