-- Kop surat sekolah (logo, instansi, kontak) dan tanda tangan pejabat opsional.
-- Berkas di bucket privat 'berkas': <proyek_id>/logo-<acak>.<ext>, <proyek_id>/ttd-<peran>-<acak>.<ext>.
-- Nama berkas selalu baru saat diganti (tanpa update objek), berkas lama dihapus klien.

alter table public.proyek
  add column logo_path text,
  add column kop_instansi text,
  add column telepon text,
  add column email text;
grant update (logo_path, kop_instansi, telepon, email) on public.proyek to authenticated;

-- simpan_proyek hanya mengubah nama & NIP saat upsert, jadi ttd_path bertahan.
alter table public.pejabat_proyek add column ttd_path text;

insert into storage.buckets (id, name, public) values ('berkas', 'berkas', false) on conflict (id) do nothing;

create policy berkas_lihat on storage.objects for select to authenticated
  using (bucket_id = 'berkas' and app.proyek_dari_path(name) in (select app.proyek_terlihat()));
create policy berkas_tambah on storage.objects for insert to authenticated
  with check (bucket_id = 'berkas' and app.proyek_dari_path(name) in (select app.proyek_tl()));
create policy berkas_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'berkas' and app.proyek_dari_path(name) in (select app.proyek_tl()));
