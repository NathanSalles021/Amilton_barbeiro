-- Buckets do Supabase Storage
-- media: fotos públicas (logo, hero, barbeiros, serviços, galeria)
-- receipts: comprovantes PIX (privado; upload feito pelo servidor, leitura por URL assinada)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media', 'media', true, 8388608, array['image/jpeg','image/png','image/webp','image/avif']),
  ('receipts', 'receipts', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

create policy "media public read" on storage.objects for select
  using (bucket_id = 'media');
create policy "media staff write" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_staff());
create policy "media staff update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_staff());
create policy "media staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_staff());

create policy "receipts finance read" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (public.has_perm('finance.view') or public.has_perm('finance.manage')));
