-- Dokumen administrasi pihak sekolah, diurus Admin (atau TL): nomor & tanggal surat.
-- Isinya dihitung dari data proyek (RAB, CCO, harian, transaksi), jadi hanya nomor & tanggal yang disimpan.
--   pendahuluan = Laporan Pendahuluan (0%) versi sekolah
--   kemajuan    = Laporan Kemajuan Penyelesaian Pekerjaan (pernyataan Kepala Sekolah)
--   bast_p2sp   = BAST hasil pekerjaan, Ketua P2SP → Kepala Sekolah
--   bast_dinas  = BAST hasil pekerjaan, Kepala Sekolah → PPK pemberi bantuan
create table public.dokumen_sekolah (
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  jenis text not null check (jenis in ('pendahuluan', 'kemajuan', 'bast_p2sp', 'bast_dinas')),
  nomor text not null default '',
  tanggal date,
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  primary key (proyek_id, jenis)
);
create index dokumen_sekolah_dibuat_oleh_idx on public.dokumen_sekolah (dibuat_oleh);

alter table public.dokumen_sekolah enable row level security;
grant select, insert, update, delete on public.dokumen_sekolah to authenticated;
create policy dokumen_sekolah_lihat on public.dokumen_sekolah for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy dokumen_sekolah_tambah on public.dokumen_sekolah for insert to authenticated with check (proyek_id in (select app.proyek_admin()));
create policy dokumen_sekolah_ubah on public.dokumen_sekolah for update to authenticated
  using (proyek_id in (select app.proyek_admin())) with check (proyek_id in (select app.proyek_admin()));
create policy dokumen_sekolah_hapus on public.dokumen_sekolah for delete to authenticated using (proyek_id in (select app.proyek_admin()));
create trigger riwayat after insert or update or delete on public.dokumen_sekolah for each row execute function app.catat_riwayat('proyek_id,jenis');

-- PPK pemberi bantuan: pihak penerima BAST dari Kepala Sekolah. Nama/NIP tetap dari data proyek.
alter table public.pejabat_proyek drop constraint pejabat_proyek_peran_check;
alter table public.pejabat_proyek add constraint pejabat_proyek_peran_check
  check (peran in ('kepala_sekolah', 'bendahara', 'ketua_p2sp', 'pelaksana', 'sekretaris', 'ppk'));

-- Kuitansi BOSP: kode rekening & kegiatan, serta wakil penerima (pemilik/direktur toko) yang menandatangani.
alter table public.transaksi
  add column kode_rekening text not null default '',
  add column kode_kegiatan text not null default '',
  add column penerima_wakil text not null default '',
  add column penerima_jabatan text not null default '';

create or replace function public.simpan_transaksi(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  v_proyek uuid := (p ->> 'proyek_id')::uuid;
begin
  insert into transaksi (id, proyek_id, tanggal, uraian, jenis, kas, ke_kas, kategori, nominal, penerima, nomor_bukti,
    kode_rekening, kode_kegiatan, penerima_wakil, penerima_jabatan)
  values (v_id, v_proyek, (p ->> 'tanggal')::date, p ->> 'uraian', p ->> 'jenis', p ->> 'kas', p ->> 'ke_kas', p ->> 'kategori',
    (p ->> 'nominal')::bigint, coalesce(p ->> 'penerima', ''), coalesce(p ->> 'nomor_bukti', ''),
    coalesce(p ->> 'kode_rekening', ''), coalesce(p ->> 'kode_kegiatan', ''), coalesce(p ->> 'penerima_wakil', ''), coalesce(p ->> 'penerima_jabatan', ''))
  on conflict (id) do update set tanggal = excluded.tanggal, uraian = excluded.uraian, jenis = excluded.jenis, kas = excluded.kas,
    ke_kas = excluded.ke_kas, kategori = excluded.kategori, nominal = excluded.nominal, penerima = excluded.penerima,
    nomor_bukti = excluded.nomor_bukti, kode_rekening = excluded.kode_rekening, kode_kegiatan = excluded.kode_kegiatan,
    penerima_wakil = excluded.penerima_wakil, penerima_jabatan = excluded.penerima_jabatan;
  delete from transaksi_pajak where transaksi_id = v_id
    and jenis not in (select e ->> 'jenis' from jsonb_array_elements(coalesce(p -> 'pajak', '[]')) e);
  insert into transaksi_pajak (transaksi_id, proyek_id, jenis, nominal, disetor_pada)
  select v_id, v_proyek, e ->> 'jenis', (e ->> 'nominal')::bigint, (e ->> 'disetor_pada')::date
  from jsonb_array_elements(coalesce(p -> 'pajak', '[]')) e
  on conflict (transaksi_id, jenis) do update set nominal = excluded.nominal, disetor_pada = excluded.disetor_pada;
  return v_id;
end $$;
revoke all on function public.simpan_transaksi(jsonb) from public, anon;
grant execute on function public.simpan_transaksi(jsonb) to authenticated;
