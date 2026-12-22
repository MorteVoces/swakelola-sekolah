-- Laporan harian ala Rumpaka: cuaca 4 waktu (tambah malam), jam kerja siang/malam, rencana kerja besok,
-- tenaga pelaksana & logistik/gudang. Kiriman lama (antrean HP) tanpa kolom baru tetap diterima.
alter table public.laporan_harian
  add column cuaca_malam text check (cuaca_malam in ('cerah', 'berawan', 'hujan', 'hujan_lebat')),
  add column jam_kerja_siang text not null default '' check (length(jam_kerja_siang) <= 40),
  add column jam_kerja_malam text not null default '' check (length(jam_kerja_malam) <= 40),
  add column rencana_besok text not null default '' check (length(rencana_besok) <= 1000);

alter table public.harian_tenaga drop constraint harian_tenaga_jenis_check;
alter table public.harian_tenaga add constraint harian_tenaga_jenis_check
  check (jenis in ('pelaksana', 'mandor', 'kepala_tukang', 'tukang', 'pekerja', 'logistik'));

create or replace function public.simpan_harian(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := (p ->> 'id')::uuid;
  v_proyek uuid := (p ->> 'proyek_id')::uuid;
  v_tanggal date := (p ->> 'tanggal')::date;
begin
  if exists (select 1 from laporan_harian where proyek_id = v_proyek and tanggal = v_tanggal and id <> v_id) then
    raise exception 'Sudah ada laporan harian tanggal %. Buka laporan itu untuk mengubahnya.', to_char(v_tanggal, 'DD-MM-YYYY')
      using errcode = '23505';
  end if;
  insert into laporan_harian (id, proyek_id, tanggal, cuaca_pagi, cuaca_siang, cuaca_sore, cuaca_malam, catatan, kendala,
    jam_kerja_siang, jam_kerja_malam, rencana_besok)
  values (v_id, v_proyek, v_tanggal, p ->> 'cuaca_pagi', p ->> 'cuaca_siang', p ->> 'cuaca_sore', p ->> 'cuaca_malam',
    coalesce(p ->> 'catatan', ''), coalesce(p ->> 'kendala', ''),
    coalesce(p ->> 'jam_kerja_siang', ''), coalesce(p ->> 'jam_kerja_malam', ''), coalesce(p ->> 'rencana_besok', ''))
  on conflict (id) do update set tanggal = excluded.tanggal, cuaca_pagi = excluded.cuaca_pagi, cuaca_siang = excluded.cuaca_siang,
    cuaca_sore = excluded.cuaca_sore, cuaca_malam = excluded.cuaca_malam, catatan = excluded.catatan, kendala = excluded.kendala,
    jam_kerja_siang = excluded.jam_kerja_siang, jam_kerja_malam = excluded.jam_kerja_malam, rencana_besok = excluded.rencana_besok;

  delete from harian_tenaga where laporan_id = v_id;
  insert into harian_tenaga (laporan_id, proyek_id, jenis, jumlah)
  select v_id, v_proyek, e ->> 'jenis', (e ->> 'jumlah')::int from jsonb_array_elements(coalesce(p -> 'tenaga', '[]')) e
  where (e ->> 'jumlah')::int > 0;

  delete from harian_alat where laporan_id = v_id;
  insert into harian_alat (laporan_id, proyek_id, nama, jumlah)
  select v_id, v_proyek, e ->> 'nama', (e ->> 'jumlah')::int from jsonb_array_elements(coalesce(p -> 'alat', '[]')) e;

  delete from harian_material where laporan_id = v_id;
  insert into harian_material (laporan_id, proyek_id, nama, satuan, volume, keterangan)
  select v_id, v_proyek, e ->> 'nama', e ->> 'satuan', (e ->> 'volume')::numeric, coalesce(e ->> 'keterangan', '')
  from jsonb_array_elements(coalesce(p -> 'material', '[]')) e;

  delete from harian_kegiatan where laporan_id = v_id;
  insert into harian_kegiatan (laporan_id, proyek_id, rab_item_id, volume)
  select v_id, v_proyek, (e ->> 'rab_item_id')::uuid, (e ->> 'volume')::numeric from jsonb_array_elements(coalesce(p -> 'kegiatan', '[]')) e;

  return v_id;
end $$;
