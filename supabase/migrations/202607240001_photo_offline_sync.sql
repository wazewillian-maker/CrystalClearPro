create table if not exists public.photo_records (
  id text primary key,
  company_id text not null,
  client_id text not null,
  pool_id text not null,
  service_id text,
  photo_type text not null check (photo_type in ('referencia', 'antes', 'depois')),
  remote_path text not null,
  sync_status text not null default 'synced',
  retry_count integer not null default 0,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

alter table public.photo_records enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pool-photos', 'pool-photos', false, 6291456, array['image/jpeg', 'image/png'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Company members read photo metadata"
on public.photo_records for select to authenticated
using (company_id = (select auth.jwt()->>'empresaId'));

create policy "Company members insert photo metadata"
on public.photo_records for insert to authenticated
with check (company_id = (select auth.jwt()->>'empresaId'));

create policy "Company members update photo metadata"
on public.photo_records for update to authenticated
using (company_id = (select auth.jwt()->>'empresaId'))
with check (company_id = (select auth.jwt()->>'empresaId'));

create policy "Company members upload pool photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'pool-photos'
  and (storage.foldername(name))[1] = 'empresas'
  and (storage.foldername(name))[2] = (select auth.jwt()->>'empresaId')
);

create policy "Company members read pool photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'pool-photos'
  and (storage.foldername(name))[1] = 'empresas'
  and (storage.foldername(name))[2] = (select auth.jwt()->>'empresaId')
);

create policy "Company members delete pool photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'pool-photos'
  and (storage.foldername(name))[1] = 'empresas'
  and (storage.foldername(name))[2] = (select auth.jwt()->>'empresaId')
);
