-- Formulir penilaian kerusakan (sama dengan Excel form-a-analisa-kerusakan): satu formulir per lantai tiap bangunan.
-- Hanya menambah: tabel kerusakan (format lama, satu per bangunan) dan isinya tidak disentuh, aplikasi versi lama tetap berjalan.
create table public.kerusakan_lantai (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null,
  menu_id uuid not null,
  lantai smallint not null default 1 check (lantai between 1 and 20),
  tanggal_survei date not null,
  -- nama bangunan, NUP, koordinat, luas, jumlah lantai, petugas
  identitas jsonb not null default '{}' check (jsonb_typeof(identitas) = 'object'),
  -- isian per kode komponen; tingkat kerusakan dan kesimpulan selalu dihitung aplikasi
  isian jsonb not null default '{}' check (jsonb_typeof(isian) = 'object'),
  sketsa_path text check (sketsa_path is null or sketsa_path like proyek_id::text || '/sketsa-%'),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  unique (menu_id, lantai),
  foreign key (menu_id, proyek_id) references public.rab_menu (id, proyek_id) on delete cascade
);
create index kerusakan_lantai_fk_idx on public.kerusakan_lantai (menu_id, proyek_id);
create index kerusakan_lantai_proyek_idx on public.kerusakan_lantai (proyek_id);
create index kerusakan_lantai_dibuat_oleh_idx on public.kerusakan_lantai (dibuat_oleh);

alter table public.kerusakan_lantai enable row level security;
grant select, insert, update, delete on public.kerusakan_lantai to authenticated;
create policy kerusakan_lantai_lihat on public.kerusakan_lantai for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy kerusakan_lantai_tambah on public.kerusakan_lantai for insert to authenticated with check (proyek_id in (select app.proyek_perencana()));
create policy kerusakan_lantai_ubah on public.kerusakan_lantai for update to authenticated
  using (proyek_id in (select app.proyek_perencana())) with check (proyek_id in (select app.proyek_perencana()));
create policy kerusakan_lantai_hapus on public.kerusakan_lantai for delete to authenticated using (proyek_id in (select app.proyek_perencana()));
create trigger jaga_pencatat before insert or update on public.kerusakan_lantai for each row execute function app.jaga_pencatat();
create trigger riwayat after insert or update or delete on public.kerusakan_lantai for each row execute function app.catat_riwayat('id');

-- Sketsa denah: bucket 'berkas', <proyek_id>/sketsa-<acak>.webp. Perencana hanya boleh menambah dan menghapus berkas sketsa.
create policy berkas_sketsa_tambah on storage.objects for insert to authenticated
  with check (bucket_id = 'berkas' and split_part(name, '/', 2) like 'sketsa-%' and app.proyek_dari_path(name) in (select app.proyek_perencana()));
create policy berkas_sketsa_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'berkas' and split_part(name, '/', 2) like 'sketsa-%' and app.proyek_dari_path(name) in (select app.proyek_perencana()));
