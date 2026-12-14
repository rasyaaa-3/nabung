-- Jalankan file ini sekali di Supabase:
-- Dashboard -> SQL Editor -> New query -> tempel semua isi file -> Run.

create table if not exists public.nabung_sync (
  room_id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.nabung_sync enable row level security;

-- Kode sinkron (room_id) dipakai sebagai "kunci" akses.
-- Siapa pun yang punya kodenya bisa membaca/menulis baris tersebut.
drop policy if exists "nabung_sync_select" on public.nabung_sync;
create policy "nabung_sync_select"
  on public.nabung_sync
  for select
  to anon, authenticated
  using (true);

drop policy if exists "nabung_sync_insert" on public.nabung_sync;
create policy "nabung_sync_insert"
  on public.nabung_sync
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "nabung_sync_update" on public.nabung_sync;
create policy "nabung_sync_update"
  on public.nabung_sync
  for update
  to anon, authenticated
  using (true)
  with check (true);

-- Beri hak akses tabel ke role yang dipakai aplikasi (anon/authenticated).
grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.nabung_sync to anon, authenticated;
