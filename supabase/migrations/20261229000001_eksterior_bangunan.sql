-- Foto eksterior per bangunan: sekolah dengan beberapa bangunan punya empat tampak untuk tiap bangunan.
-- Baris lama masuk "Bangunan 1"; nama bisa diganti (semua tampak bangunan itu ikut).
alter table public.foto_eksterior
  add column bangunan text not null default 'Bangunan 1' check (length(btrim(bangunan)) between 1 and 60);
alter table public.foto_eksterior drop constraint foto_eksterior_pkey;
alter table public.foto_eksterior add primary key (proyek_id, bangunan, sisi);

drop trigger riwayat on public.foto_eksterior;
create trigger riwayat after insert or update or delete on public.foto_eksterior
  for each row execute function app.catat_riwayat('proyek_id,bangunan,sisi');
