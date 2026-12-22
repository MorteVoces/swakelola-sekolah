-- Tahap 2 (bug report Morte 22 Des): kategori material/upah dan overhead + profit (maks 10%) per AHSP.
alter table public.sumber_daya add column kategori text check (kategori is null or length(kategori) <= 80);
alter table public.ahsp add column overhead_persen numeric(5, 2) not null default 0 check (overhead_persen between 0 and 10);
-- Nilai O&P yang dibekukan saat RAB disahkan (selama draf memakai nilai AHSP terkini)
alter table public.rab_item add column overhead_persen numeric(5, 2) check (overhead_persen between 0 and 10);

create or replace function public.impor_sumber_daya(p jsonb, p_daerah text, p_tahun int, p_pustaka uuid) returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_kantor uuid := app.kantor_saya();
  v_pustaka uuid := app.pustaka_saya(p_pustaka);
  n int;
begin
  insert into sumber_daya (kantor_id, pustaka_id, kode, nama, jenis, satuan, kategori)
  select v_kantor, v_pustaka, e ->> 'kode', e ->> 'nama', e ->> 'jenis', e ->> 'satuan', nullif(btrim(e ->> 'kategori'), '')
  from jsonb_array_elements(p) e
  on conflict (pustaka_id, kode) do update set nama = excluded.nama, jenis = excluded.jenis, satuan = excluded.satuan,
    kategori = coalesce(excluded.kategori, sumber_daya.kategori)
  where sumber_daya.nama is distinct from excluded.nama
     or sumber_daya.jenis is distinct from excluded.jenis
     or sumber_daya.satuan is distinct from excluded.satuan
     or (excluded.kategori is not null and sumber_daya.kategori is distinct from excluded.kategori);

  insert into harga_dasar (sumber_daya_id, daerah, tahun, harga)
  select s.id, p_daerah, p_tahun, (e ->> 'harga')::bigint
  from jsonb_array_elements(p) e
  join sumber_daya s on s.pustaka_id = v_pustaka and s.kode = e ->> 'kode'
  on conflict (sumber_daya_id, daerah, tahun) do update set harga = excluded.harga
  where harga_dasar.harga is distinct from excluded.harga;

  select count(*) into n from jsonb_array_elements(p);
  return n;
end $$;


create or replace function public.impor_ahsp(p jsonb, p_pustaka uuid) returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_kantor uuid := app.kantor_saya();
  v_pustaka uuid := app.pustaka_saya(p_pustaka);
  v_kode text;
  v_sd text;
  n int;
begin
  select a ->> 'kode' into v_kode
  from jsonb_array_elements(p) a
  where jsonb_array_length(coalesce(a -> 'komponen', '[]'::jsonb)) = 0
  limit 1;
  if found then
    raise exception 'AHSP % tidak punya komponen', v_kode;
  end if;

  create temp table if not exists _komponen (kode text, sumber_daya_id uuid, koefisien numeric) on commit drop;
  truncate _komponen;
  insert into _komponen
  select a ->> 'kode',
    case when k ? 'sumber_daya_id'
      then (select s.id from sumber_daya s where s.kantor_id = v_kantor and s.id = (k ->> 'sumber_daya_id')::uuid)
      else (select s.id from sumber_daya s where s.pustaka_id = v_pustaka and s.kode = k ->> 'kode_sumber_daya') end,
    (k ->> 'koefisien')::numeric
  from jsonb_array_elements(p) a, jsonb_array_elements(a -> 'komponen') k;
  analyze _komponen; -- tanpa statistik, perencana memilih nested loop yang lambat untuk ribuan baris

  select k.kode into v_kode from _komponen k where k.sumber_daya_id is null limit 1;
  if found then
    select coalesce(k ->> 'kode_sumber_daya', k ->> 'sumber_daya_id') into v_sd
    from jsonb_array_elements(p) a, jsonb_array_elements(a -> 'komponen') k
    where a ->> 'kode' = v_kode
      and not exists (select 1 from sumber_daya s where
        (k ? 'sumber_daya_id' and s.kantor_id = v_kantor and s.id::text = k ->> 'sumber_daya_id')
        or (not k ? 'sumber_daya_id' and s.pustaka_id = v_pustaka and s.kode = k ->> 'kode_sumber_daya'))
    limit 1;
    raise exception 'Kode sumber daya % tidak ada di pustaka (AHSP %)', v_sd, v_kode;
  end if;

  insert into ahsp (kantor_id, pustaka_id, kode, uraian, satuan, overhead_persen)
  select v_kantor, v_pustaka, a ->> 'kode', a ->> 'uraian', a ->> 'satuan', coalesce((a ->> 'overhead_persen')::numeric, 0)
  from jsonb_array_elements(p) a
  on conflict (pustaka_id, kode) do update set uraian = excluded.uraian, satuan = excluded.satuan
  where ahsp.uraian is distinct from excluded.uraian or ahsp.satuan is distinct from excluded.satuan;

  -- O&P hanya diubah bila dikirim (impor Excel tanpa kolom O&P tidak menghapus nilai lama)
  update ahsp h set overhead_persen = (a ->> 'overhead_persen')::numeric
  from jsonb_array_elements(p) a
  where h.pustaka_id = v_pustaka and h.kode = a ->> 'kode' and a ? 'overhead_persen'
    and h.overhead_persen is distinct from (a ->> 'overhead_persen')::numeric;

  insert into ahsp_komponen (ahsp_id, sumber_daya_id, koefisien)
  select h.id, k.sumber_daya_id, k.koefisien
  from _komponen k join ahsp h on h.pustaka_id = v_pustaka and h.kode = k.kode
  on conflict (ahsp_id, sumber_daya_id) do update set koefisien = excluded.koefisien
  where ahsp_komponen.koefisien is distinct from excluded.koefisien;

  delete from ahsp_komponen ak
  using ahsp h
  where h.pustaka_id = v_pustaka and ak.ahsp_id = h.id
    and h.kode in (select k.kode from _komponen k)
    and not exists (select 1 from _komponen k where k.kode = h.kode and k.sumber_daya_id = ak.sumber_daya_id);

  select count(*) into n from jsonb_array_elements(p);
  return n;
end $$;


create or replace function public.sahkan_rab(p uuid, p_nilai bigint default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_kurang text;
begin
  if not (app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya perencana proyek atau Team Leader yang bisa mengesahkan RAB' using errcode = '42501';
  end if;
  perform 1 from proyek where id = p for update;
  if not app.rab_terbuka(p) then
    raise exception 'RAB sudah disahkan';
  end if;
  if not exists (select 1 from rab_pengaturan where proyek_id = p) then
    raise exception 'Pilih daerah dan tahun harga dulu';
  end if;
  if not exists (select 1 from rab_item where proyek_id = p) then
    raise exception 'RAB masih kosong';
  end if;
  select string_agg(distinct a.kode, ', ' order by a.kode) into v_kurang
  from rab_item r join ahsp a on a.id = r.ahsp_id
  where r.proyek_id = p and not exists (select 1 from ahsp_komponen k where k.ahsp_id = a.id);
  if v_kurang is not null then
    raise exception 'AHSP tanpa komponen: %', v_kurang;
  end if;
  select string_agg(distinct kode, ', ' order by kode) into v_kurang
  from v_rab_komponen where proyek_id = p and harga is null;
  if v_kurang is not null then
    raise exception 'Ada sumber daya tanpa harga dasar: %', v_kurang;
  end if;
  insert into rab_item_komponen (rab_item_id, sumber_daya_id, kode, nama, jenis, satuan, koefisien, harga)
  select rab_item_id, sumber_daya_id, kode, nama, jenis, satuan, koefisien, harga
  from v_rab_komponen where proyek_id = p;
  -- Overhead + profit dibekukan bersama komponen (perubahan AHSP sesudahnya tidak mengubah RAB sah)
  update rab_item r set overhead_persen = a.overhead_persen
  from ahsp a where a.id = r.ahsp_id and r.proyek_id = p and r.overhead_persen is distinct from a.overhead_persen;
  update proyek set status_rab = 'disahkan',
    nilai_bantuan = case when nilai_bantuan = 0 and coalesce(p_nilai, 0) > 0 then p_nilai else nilai_bantuan end
  where id = p;
end $$;
