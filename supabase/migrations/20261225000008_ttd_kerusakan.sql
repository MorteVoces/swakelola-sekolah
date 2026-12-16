-- Basis data penanda tangan (per kantor, dipakai bersama) dan susunan tanda tangan per dokumen per proyek.
-- Tanda tangan tetap basah: yang disimpan hanya jabatan, nama, NIP, instansi.
create table public.penanda_tangan (
  id uuid primary key default gen_random_uuid(),
  kantor_id uuid not null references public.kantor (id) default app.kantor_saya(),
  jabatan text not null check (btrim(jabatan) <> '' and length(jabatan) <= 120),
  nama text not null check (length(nama) <= 120),
  nip text not null default '' check (length(nip) <= 40),
  instansi text not null default '' check (length(instansi) <= 160),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now()
);
create index penanda_tangan_kantor_idx on public.penanda_tangan (kantor_id);
create index penanda_tangan_dibuat_oleh_idx on public.penanda_tangan (dibuat_oleh);
alter table public.penanda_tangan enable row level security;
grant select, insert, update, delete on public.penanda_tangan to authenticated;
create policy penanda_tangan_lihat on public.penanda_tangan for select to authenticated using (kantor_id = (select app.kantor_saya()));
create policy penanda_tangan_tambah on public.penanda_tangan for insert to authenticated with check (kantor_id = (select app.kantor_saya()));
create policy penanda_tangan_ubah on public.penanda_tangan for update to authenticated
  using (kantor_id = (select app.kantor_saya())) with check (kantor_id = (select app.kantor_saya()));
create policy penanda_tangan_hapus on public.penanda_tangan for delete to authenticated using (kantor_id = (select app.kantor_saya()));
create trigger jaga_pencatat before insert or update on public.penanda_tangan for each row execute function app.jaga_pencatat();
create trigger riwayat after insert or update or delete on public.penanda_tangan for each row execute function app.catat_riwayat('id');

create table public.ttd_dokumen (
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  dokumen text not null check (dokumen in ('kerusakan')),
  kolom jsonb not null default '[]' check (jsonb_typeof(kolom) = 'array' and jsonb_array_length(kolom) <= 6),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  primary key (proyek_id, dokumen)
);
create index ttd_dokumen_dibuat_oleh_idx on public.ttd_dokumen (dibuat_oleh);
alter table public.ttd_dokumen enable row level security;
grant select, insert, update, delete on public.ttd_dokumen to authenticated;
create policy ttd_dokumen_lihat on public.ttd_dokumen for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy ttd_dokumen_tambah on public.ttd_dokumen for insert to authenticated with check (proyek_id in (select app.proyek_perencana()));
create policy ttd_dokumen_ubah on public.ttd_dokumen for update to authenticated
  using (proyek_id in (select app.proyek_perencana())) with check (proyek_id in (select app.proyek_perencana()));
create policy ttd_dokumen_hapus on public.ttd_dokumen for delete to authenticated using (proyek_id in (select app.proyek_perencana()));
create trigger jaga_pencatat before insert or update on public.ttd_dokumen for each row execute function app.jaga_pencatat();
create trigger riwayat after insert or update or delete on public.ttd_dokumen for each row execute function app.catat_riwayat('proyek_id,dokumen');

-- Identitas bangunan pada kepala Formulir Penilaian Kerusakan Bangunan (NUP, luas, jumlah lantai, koordinat).
alter table public.kerusakan add column identitas jsonb not null default '{}' check (jsonb_typeof(identitas) = 'object');
