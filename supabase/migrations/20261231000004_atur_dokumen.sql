-- Atur TTD per jenis dokumen (dulu hanya analisis kerusakan) dan teks dokumen yang diubah langsung di pratinjau cetak.
-- Hanya menambah: susunan tanda tangan yang sudah tersimpan tidak diubah, aplikasi versi lama tetap berjalan.

-- ---------- 1. Siapa boleh mengatur dokumen apa ----------
-- Awalan nama dokumen = pemiliknya: rencana (perencana), lapangan (pengawas dan admin), keuangan (admin), umum (ketiganya).
-- Team Leader termasuk di app.proyek_perencana() dan app.proyek_admin(), jadi boleh semuanya.
create function app.boleh_atur_dokumen(p uuid, d text) returns boolean
language sql stable security invoker set search_path = public as $$
  select case
    when d = 'kerusakan' or d like 'rencana-%' then p in (select app.proyek_perencana())
    when d like 'keuangan-%' then p in (select app.proyek_admin())
    when d like 'lapangan-%' then p in (select app.proyek_admin()) or p in (select app.proyek_berjabatan('pengawas'))
    when d like 'umum-%' then p in (select app.proyek_perencana()) or p in (select app.proyek_admin()) or p in (select app.proyek_berjabatan('pengawas'))
    else false end
$$;
revoke all on function app.boleh_atur_dokumen(uuid, text) from public, anon;
grant execute on function app.boleh_atur_dokumen(uuid, text) to authenticated;

-- ---------- 2. Susunan tanda tangan untuk semua jenis dokumen ----------
alter table public.ttd_dokumen drop constraint ttd_dokumen_dokumen_check;
alter table public.ttd_dokumen add constraint ttd_dokumen_dokumen_check
  check (dokumen = 'kerusakan' or dokumen ~ '^(rencana|lapangan|keuangan|umum)-[a-z0-9-]{1,50}$');
alter table public.ttd_dokumen add column ukuran jsonb not null default '{}' check (jsonb_typeof(ukuran) = 'object');
comment on column public.ttd_dokumen.ukuran is 'teks = persen ukuran huruf, ruang = tinggi ruang tanda tangan (mm); kosong = bawaan.';

drop policy ttd_dokumen_tambah on public.ttd_dokumen;
drop policy ttd_dokumen_ubah on public.ttd_dokumen;
drop policy ttd_dokumen_hapus on public.ttd_dokumen;
create policy ttd_dokumen_tambah on public.ttd_dokumen for insert to authenticated with check (app.boleh_atur_dokumen(proyek_id, dokumen));
create policy ttd_dokumen_ubah on public.ttd_dokumen for update to authenticated
  using (app.boleh_atur_dokumen(proyek_id, dokumen)) with check (app.boleh_atur_dokumen(proyek_id, dokumen));
create policy ttd_dokumen_hapus on public.ttd_dokumen for delete to authenticated using (app.boleh_atur_dokumen(proyek_id, dokumen));

-- ---------- 3. Teks yang diubah di kertas: satu baris per teks per lembar; tidak ada baris = teks bawaan ----------
create table public.teks_dokumen (
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  dokumen text not null check (dokumen = 'kerusakan' or dokumen ~ '^(rencana|lapangan|keuangan|umum)-[a-z0-9-]{1,50}$'),
  -- lembar = dokumen satu periode, mis. mingguan/3
  lembar text not null check (length(lembar) between 1 and 160),
  kunci text not null check (kunci ~ '^[a-z0-9-]{1,40}$'),
  teks text not null check (btrim(teks) <> '' and length(teks) <= 4000),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  primary key (proyek_id, dokumen, lembar, kunci)
);
create index teks_dokumen_dibuat_oleh_idx on public.teks_dokumen (dibuat_oleh);
alter table public.teks_dokumen enable row level security;
grant select, insert, update, delete on public.teks_dokumen to authenticated;
create policy teks_dokumen_lihat on public.teks_dokumen for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy teks_dokumen_tambah on public.teks_dokumen for insert to authenticated with check (app.boleh_atur_dokumen(proyek_id, dokumen));
create policy teks_dokumen_ubah on public.teks_dokumen for update to authenticated
  using (app.boleh_atur_dokumen(proyek_id, dokumen)) with check (app.boleh_atur_dokumen(proyek_id, dokumen));
create policy teks_dokumen_hapus on public.teks_dokumen for delete to authenticated using (app.boleh_atur_dokumen(proyek_id, dokumen));
create trigger jaga_pencatat before insert or update on public.teks_dokumen for each row execute function app.jaga_pencatat();
create trigger riwayat after insert or update or delete on public.teks_dokumen for each row execute function app.catat_riwayat('proyek_id,dokumen,lembar,kunci');
