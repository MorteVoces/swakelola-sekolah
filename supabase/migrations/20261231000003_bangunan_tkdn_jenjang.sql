-- RAB per bangunan: kategori Management dan Sanitasi, jenjang SMP dan SMA, TKDN (opsional per proyek), dan harga ketik untuk
-- pekerjaan lumpsum. Hanya menambah kolom dan pilihan; isi yang sudah ada tidak diubah dan aplikasi versi lama tetap berjalan.

-- ---------- 1. Pilihan baru ----------
-- 'persiapan' tetap diterima untuk RAB lama; di aplikasi tidak ditawarkan lagi.
alter table public.rab_menu drop constraint rab_menu_kategori_check;
alter table public.rab_menu add constraint rab_menu_kategori_check
  check (kategori in ('persiapan', 'bangun_baru', 'rehabilitasi', 'sanitasi', 'management', 'perabot'));
alter table public.proyek drop constraint proyek_jenjang_check;
alter table public.proyek add constraint proyek_jenjang_check check (jenjang in ('TK-PAUD', 'SD', 'SMP', 'SMA', 'SLB'));

-- ---------- 2. TKDN: persen per sumber daya; kosong = belum diisi, bukan nol ----------
alter table public.sumber_daya add column tkdn_persen numeric(5, 2) check (tkdn_persen between 0 and 100);
alter table public.rab_item add column tkdn_persen numeric(5, 2) check (tkdn_persen between 0 and 100);
alter table public.rab_item_komponen add column tkdn_persen numeric(5, 2) check (tkdn_persen between 0 and 100);
alter table public.rab_pengaturan add column tkdn_aktif boolean not null default false;
comment on column public.rab_item.tkdn_persen is 'Hanya untuk pekerjaan lumpsum tanpa analisa; selain itu TKDN dihitung dari sumber daya.';
comment on column public.rab_pengaturan.tkdn_aktif is 'Tampilkan TKDN di RAB, rekap, RPD, dan cetakan proyek ini. Tidak memengaruhi harga.';

create or replace view public.v_rab_komponen with (security_invoker = true) as
  select r.proyek_id, r.id as rab_item_id, s.id as sumber_daya_id, s.kode, s.nama, s.jenis, s.satuan,
         k.koefisien, h.harga, 'pustaka'::text as sumber, s.tkdn_persen
  from public.rab_item r
  join public.proyek p on p.id = r.proyek_id and p.status_rab = 'draf'
  join public.ahsp_komponen k on k.ahsp_id = r.ahsp_id
  join public.sumber_daya s on s.id = k.sumber_daya_id
  left join public.rab_pengaturan g on g.proyek_id = r.proyek_id
  left join public.harga_dasar h on h.sumber_daya_id = s.id and h.daerah = g.daerah and h.tahun = g.tahun
  union all
  select r.proyek_id, r.id, b.sumber_daya_id, b.kode, b.nama, b.jenis, b.satuan, b.koefisien, b.harga, 'beku', b.tkdn_persen
  from public.rab_item_komponen b
  join public.rab_item r on r.id = b.rab_item_id
  join public.proyek p on p.id = r.proyek_id and p.status_rab = 'disahkan';

-- ---------- 3. Impor harga dasar: TKDN ikut bila dikirim, yang lama tidak terhapus ----------
create or replace function public.impor_sumber_daya(p jsonb, p_daerah text, p_tahun int, p_pustaka uuid) returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_kantor uuid := app.kantor_saya();
  v_pustaka uuid := app.pustaka_saya(p_pustaka);
  n int;
begin
  insert into sumber_daya (kantor_id, pustaka_id, kode, nama, jenis, satuan, kategori, tkdn_persen)
  select v_kantor, v_pustaka, e ->> 'kode', e ->> 'nama', e ->> 'jenis', e ->> 'satuan', nullif(btrim(e ->> 'kategori'), ''), (e ->> 'tkdn_persen')::numeric
  from jsonb_array_elements(p) e
  on conflict (pustaka_id, kode) do update set nama = excluded.nama, jenis = excluded.jenis, satuan = excluded.satuan,
    kategori = coalesce(excluded.kategori, sumber_daya.kategori), tkdn_persen = coalesce(excluded.tkdn_persen, sumber_daya.tkdn_persen)
  where sumber_daya.nama is distinct from excluded.nama
     or sumber_daya.jenis is distinct from excluded.jenis
     or sumber_daya.satuan is distinct from excluded.satuan
     or (excluded.kategori is not null and sumber_daya.kategori is distinct from excluded.kategori)
     or (excluded.tkdn_persen is not null and sumber_daya.tkdn_persen is distinct from excluded.tkdn_persen);

  insert into harga_dasar (sumber_daya_id, daerah, tahun, harga)
  select s.id, p_daerah, p_tahun, (e ->> 'harga')::bigint
  from jsonb_array_elements(p) e
  join sumber_daya s on s.pustaka_id = v_pustaka and s.kode = e ->> 'kode'
  on conflict (sumber_daya_id, daerah, tahun) do update set harga = excluded.harga
  where harga_dasar.harga is distinct from excluded.harga;

  select count(*) into n from jsonb_array_elements(p);
  return n;
end $$;

-- ---------- 4. Simpan lembar RAB: TKDN item lumpsum ikut disimpan ----------
create or replace function public.simpan_lembar_rab(p uuid, data jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare
  x jsonb;
  v_id uuid;
begin
  if not app.boleh_ubah_rab(p) then
    raise exception 'Tidak tersimpan: RAB terkunci, sedang menunggu dicek, atau Anda tidak berhak' using errcode = '42501';
  end if;
  for x in select * from jsonb_array_elements(coalesce(data -> 'menu', '[]')) loop
    v_id := (x ->> 'id')::uuid;
    if coalesce((x ->> 'baru')::boolean, false) then
      insert into rab_menu (id, proyek_id, urutan, kategori, nama, jumlah, satuan, judul_draf)
      values (v_id, p, (x ->> 'urutan')::int, x ->> 'kategori', x ->> 'nama', (x ->> 'jumlah')::int, x ->> 'satuan',
        array(select jsonb_array_elements_text(coalesce(x -> 'judul_draf', '[]'))));
    else
      update rab_menu m set
        urutan = case when x ? 'urutan' then (x ->> 'urutan')::int else m.urutan end,
        kategori = case when x ? 'kategori' then x ->> 'kategori' else m.kategori end,
        nama = case when x ? 'nama' then x ->> 'nama' else m.nama end,
        jumlah = case when x ? 'jumlah' then (x ->> 'jumlah')::int else m.jumlah end,
        satuan = case when x ? 'satuan' then x ->> 'satuan' else m.satuan end,
        judul_draf = case when x ? 'judul_draf' then array(select jsonb_array_elements_text(x -> 'judul_draf')) else m.judul_draf end
      where m.id = v_id and m.proyek_id = p;
      if not found then raise exception 'Bangunan sudah dihapus pengguna lain. Muat ulang halaman.' using errcode = 'P0002'; end if;
    end if;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(data -> 'item', '[]')) loop
    v_id := (x ->> 'id')::uuid;
    if coalesce((x ->> 'baru')::boolean, false) then
      insert into rab_item (id, proyek_id, menu_id, urutan, kelompok, uraian, satuan, volume, ahsp_id, harga_manual, tkdn_persen)
      values (v_id, p, (x ->> 'menu_id')::uuid, (x ->> 'urutan')::int, coalesce(x ->> 'kelompok', ''), x ->> 'uraian', x ->> 'satuan',
        (x ->> 'volume')::numeric, (x ->> 'ahsp_id')::uuid, (x ->> 'harga_manual')::bigint, (x ->> 'tkdn_persen')::numeric);
    else
      update rab_item i set
        menu_id = case when x ? 'menu_id' then (x ->> 'menu_id')::uuid else i.menu_id end,
        urutan = case when x ? 'urutan' then (x ->> 'urutan')::int else i.urutan end,
        kelompok = case when x ? 'kelompok' then x ->> 'kelompok' else i.kelompok end,
        uraian = case when x ? 'uraian' then x ->> 'uraian' else i.uraian end,
        satuan = case when x ? 'satuan' then x ->> 'satuan' else i.satuan end,
        volume = case when x ? 'volume' then (x ->> 'volume')::numeric else i.volume end,
        ahsp_id = case when x ? 'ahsp_id' then (x ->> 'ahsp_id')::uuid else i.ahsp_id end,
        harga_manual = case when x ? 'harga_manual' then (x ->> 'harga_manual')::bigint else i.harga_manual end,
        tkdn_persen = case when x ? 'tkdn_persen' then (x ->> 'tkdn_persen')::numeric else i.tkdn_persen end
      where i.id = v_id and i.proyek_id = p;
      if not found then raise exception 'Baris sudah dihapus pengguna lain. Muat ulang halaman.' using errcode = 'P0002'; end if;
    end if;
  end loop;
  delete from rab_item i where i.proyek_id = p and i.id in (select t::uuid from jsonb_array_elements_text(coalesce(data -> 'hapus_item', '[]')) t);
  if exists (select 1 from rab_item i where i.proyek_id = p and i.menu_id in (select t::uuid from jsonb_array_elements_text(coalesce(data -> 'hapus_menu', '[]')) t)) then
    raise exception 'Ada pekerjaan baru dari pengguna lain di bangunan ini. Muat ulang halaman.' using errcode = '40001';
  end if;
  delete from rab_menu m where m.proyek_id = p and m.id in (select t::uuid from jsonb_array_elements_text(coalesce(data -> 'hapus_menu', '[]')) t);
end $$;

-- ---------- 5. Minta dicek: pekerjaan lumpsum boleh tanpa analisa ----------
/* Pasangannya satuanLumpsum (lembar-core.ts). */
create function app.satuan_lumpsum(t text) returns boolean
language sql immutable set search_path = public as $$
  select btrim(coalesce(t, '')) ~* '^(ls|lump ?sum|paket)\.?$'
$$;
revoke all on function app.satuan_lumpsum(text) from public, anon;
grant execute on function app.satuan_lumpsum(text) to authenticated;

create or replace function public.ajukan_rab(p uuid, p_nilai bigint) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_n int;
  v_kurang text;
begin
  if not (app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya perencana proyek atau Team Leader yang bisa meminta RAB dicek' using errcode = '42501';
  end if;
  perform 1 from proyek where id = p for update;
  if not app.rab_bisa_diisi(p) then
    raise exception 'RAB sudah menunggu dicek atau terkunci' using errcode = '55000';
  end if;
  if coalesce(p_nilai, -1) < 0 then
    raise exception 'Nilai kontrak tidak boleh negatif';
  end if;
  if not exists (select 1 from rab_pengaturan where proyek_id = p) then
    raise exception 'Pilih daerah dan tahun harga dulu';
  end if;
  if not exists (select 1 from rab_item where proyek_id = p) then
    raise exception 'RAB masih kosong';
  end if;
  -- Harga satuan dari analisa; hanya pekerjaan lumpsum yang harganya boleh diketik. Pasangannya tanpaAnalisa (lembar-core.ts).
  select count(*) into v_n from rab_item where proyek_id = p and ahsp_id is null
    and not (app.satuan_lumpsum(satuan) and harga_manual > 0);
  if v_n > 0 then
    raise exception '% pekerjaan belum punya analisa', v_n;
  end if;
  select string_agg(distinct kode, ', ' order by kode) into v_kurang from v_rab_komponen where proyek_id = p and harga is null;
  if v_kurang is not null then
    raise exception 'Ada sumber daya tanpa harga dasar: %', v_kurang;
  end if;
  update proyek set rab_diajukan_pada = now(), rab_diajukan_oleh = auth.uid(), rab_catatan = null, nilai_bantuan = p_nilai where id = p;
end $$;

-- ---------- 6. Kunci: TKDN dibekukan bersama koefisien dan harga ----------
create or replace function public.sahkan_rab(p uuid, p_nilai bigint default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_kurang text;
begin
  if not (app.punya_jabatan(p, 'pengawas') or app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya pengawas, perencana proyek, atau Team Leader yang bisa mengunci RAB' using errcode = '42501';
  end if;
  perform 1 from proyek where id = p for update;
  if not app.rab_terbuka(p) then
    raise exception 'RAB sudah dikunci';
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
  update proyek set rab_diajukan_pada = null, rab_diajukan_oleh = null, rab_catatan = null where id = p;
  insert into rab_item_komponen (rab_item_id, sumber_daya_id, kode, nama, jenis, satuan, koefisien, harga, tkdn_persen)
  select rab_item_id, sumber_daya_id, kode, nama, jenis, satuan, koefisien, harga, tkdn_persen
  from v_rab_komponen where proyek_id = p;
  update rab_item r set overhead_persen = a.overhead_persen
  from ahsp a where a.id = r.ahsp_id and r.proyek_id = p and r.overhead_persen is distinct from a.overhead_persen;
  update proyek set status_rab = 'disahkan',
    nilai_bantuan = case when coalesce(p_nilai, 0) > 0 then p_nilai else nilai_bantuan end
  where id = p;
end $$;
