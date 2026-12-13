-- Analisis kerusakan & kondisi eksisting per ruang (menu RAB). Ditulis Perencana atau TL; dibaca anggota proyek.
-- Komponen = daftar {nama, bobot (%), rusak (%), keterangan}; tingkat kerusakan dihitung di klien (Σ bobot × rusak).
create table public.kerusakan (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null,
  menu_id uuid not null unique,
  tanggal_survei date not null,
  kondisi_eksisting text not null default '',
  komponen jsonb not null default '[]' check (jsonb_typeof(komponen) = 'array'),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  foreign key (menu_id, proyek_id) references public.rab_menu (id, proyek_id) on delete cascade
);
create index kerusakan_fk_idx on public.kerusakan (menu_id, proyek_id);
create index kerusakan_proyek_idx on public.kerusakan (proyek_id);
create index kerusakan_dibuat_oleh_idx on public.kerusakan (dibuat_oleh);

alter table public.kerusakan enable row level security;
grant select, insert, update, delete on public.kerusakan to authenticated;
create policy kerusakan_lihat on public.kerusakan for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy kerusakan_tambah on public.kerusakan for insert to authenticated with check (proyek_id in (select app.proyek_perencana()));
create policy kerusakan_ubah on public.kerusakan for update to authenticated
  using (proyek_id in (select app.proyek_perencana())) with check (proyek_id in (select app.proyek_perencana()));
create policy kerusakan_hapus on public.kerusakan for delete to authenticated using (proyek_id in (select app.proyek_perencana()));
create trigger riwayat after insert or update or delete on public.kerusakan for each row execute function app.catat_riwayat('id');
