-- RAB seperti lembar Excel + alur "Minta dicek" (rencana teknis Perencana, ADR 0001). Hanya menambah kolom dan fungsi:
-- aplikasi versi lama tetap berjalan (status_rab tetap draf/disahkan).
--   Draf → Menunggu dicek (rab_diajukan_pada terisi, RAB hanya-baca) → Terkunci (status_rab = disahkan).

-- ---------- 1. Kolom ----------
alter table public.proyek
  add column rab_diajukan_pada timestamptz,
  add column rab_diajukan_oleh uuid references public.pengguna (id) on delete set null,
  add column rab_catatan text check (length(rab_catatan) <= 1000);
create index proyek_rab_diajukan_oleh_idx on public.proyek (rab_diajukan_oleh);
comment on column public.proyek.rab_diajukan_pada is 'Terisi = RAB menunggu dicek pengawas (hanya-baca).';
comment on column public.proyek.rab_catatan is 'Catatan pengawas saat mengembalikan RAB; dikosongkan ketika diminta dicek lagi atau dikunci.';

-- Judul/sub judul yang belum berisi item ("Judul › Sub judul"); judul berisi item tetap di rab_item.kelompok.
alter table public.rab_menu add column judul_draf text[] not null default '{}' check (cardinality(judul_draf) <= 200);

alter table public.rab_item drop constraint rab_item_kelompok_check;
alter table public.rab_item add constraint rab_item_kelompok_check check (length(kelompok) <= 250);

-- ---------- 2. Kapan RAB boleh diisi ----------
create function app.rab_bisa_diisi(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from proyek where id = p and status_rab = 'draf' and rab_diajukan_pada is null)
$$;

/* Pekerjaan lapangan mulai = sudah ada laporan harian, MC 0%, atau CCO. */
create function app.lapangan_mulai(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from laporan_harian where proyek_id = p)
    or exists (select 1 from mc0 where proyek_id = p)
    or exists (select 1 from cco where proyek_id = p)
$$;
revoke all on function app.rab_bisa_diisi(uuid), app.lapangan_mulai(uuid) from public, anon;
grant execute on function app.rab_bisa_diisi(uuid), app.lapangan_mulai(uuid) to authenticated;

create or replace function app.boleh_ubah_rab(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) and app.rab_bisa_diisi(p)
$$;

create or replace function app.proyek_ubah_rab() returns setof uuid
language sql stable security definer set search_path = public as $$
  select pr.id from proyek pr
  where pr.status_rab = 'draf' and pr.rab_diajukan_pada is null
    and pr.id in (select app.proyek_berjabatan('perencana') union select app.proyek_tl())
$$;

create or replace function app.jaga_rab_draf() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_proyek uuid := case when tg_op = 'DELETE' then old.proyek_id else new.proyek_id end;
  v_status text;
  v_diajukan timestamptz;
begin
  select status_rab, rab_diajukan_pada into v_status, v_diajukan from proyek where id = v_proyek for share;
  if found and v_status <> 'draf' then
    raise exception 'RAB sudah disahkan; buka kembali dulu untuk mengubah' using errcode = '55000';
  end if;
  if found and v_diajukan is not null then
    raise exception 'RAB sedang menunggu dicek; tarik kembali dulu untuk mengubah' using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

-- Backup volume rencana mengisi volume item, jadi ikut terkunci selama RAB menunggu dicek.
create function app.jaga_backup_rencana() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_proyek uuid := case when tg_op = 'DELETE' then old.proyek_id else new.proyek_id end;
  v_jenis text := case when tg_op = 'DELETE' then old.jenis else new.jenis end;
begin
  if v_jenis = 'rencana' and exists (select 1 from proyek where id = v_proyek and rab_diajukan_pada is not null) then
    raise exception 'RAB sedang menunggu dicek; tarik kembali dulu untuk mengubah backup volume' using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function app.jaga_backup_rencana() from public, anon, authenticated;
create trigger jaga_backup_rencana before insert or update or delete on public.backup_segmen
  for each row execute function app.jaga_backup_rencana();

-- ---------- 3. Minta dicek, tarik kembali, kembalikan ----------
create function public.ajukan_rab(p uuid, p_nilai bigint) returns void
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
  -- Harga satuan selalu dari analisa. Melonggarkan aturan ini cukup di blok ini dan bolehMintaDicek (status-rab-core.ts).
  select count(*) into v_n from rab_item where proyek_id = p and ahsp_id is null;
  if v_n > 0 then
    raise exception '% pekerjaan belum punya analisa', v_n;
  end if;
  select string_agg(distinct kode, ', ' order by kode) into v_kurang from v_rab_komponen where proyek_id = p and harga is null;
  if v_kurang is not null then
    raise exception 'Ada sumber daya tanpa harga dasar: %', v_kurang;
  end if;
  update proyek set rab_diajukan_pada = now(), rab_diajukan_oleh = auth.uid(), rab_catatan = null, nilai_bantuan = p_nilai where id = p;
end $$;

create function public.tarik_rab(p uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya perencana proyek atau Team Leader yang bisa menarik RAB' using errcode = '42501';
  end if;
  update proyek set rab_diajukan_pada = null, rab_diajukan_oleh = null
  where id = p and status_rab = 'draf' and rab_diajukan_pada is not null;
  if not found then
    raise exception 'RAB tidak sedang menunggu dicek' using errcode = '55000';
  end if;
end $$;

create function public.kembalikan_rab(p uuid, p_catatan text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (app.punya_jabatan(p, 'pengawas') or app.tl_proyek(p)) then
    raise exception 'Hanya pengawas proyek atau Team Leader yang bisa mengembalikan RAB' using errcode = '42501';
  end if;
  if btrim(coalesce(p_catatan, '')) = '' then
    raise exception 'Isi catatan supaya perencana tahu apa yang perlu diperbaiki';
  end if;
  update proyek set rab_diajukan_pada = null, rab_diajukan_oleh = null, rab_catatan = btrim(p_catatan)
  where id = p and status_rab = 'draf' and rab_diajukan_pada is not null;
  if not found then
    raise exception 'RAB tidak sedang menunggu dicek' using errcode = '55000';
  end if;
end $$;

-- ---------- 4. Kunci: sama seperti sebelumnya, hanya status menunggu dicek dilepas lebih dulu ----------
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
  insert into rab_item_komponen (rab_item_id, sumber_daya_id, kode, nama, jenis, satuan, koefisien, harga)
  select rab_item_id, sumber_daya_id, kode, nama, jenis, satuan, koefisien, harga
  from v_rab_komponen where proyek_id = p;
  update rab_item r set overhead_persen = a.overhead_persen
  from ahsp a where a.id = r.ahsp_id and r.proyek_id = p and r.overhead_persen is distinct from a.overhead_persen;
  update proyek set status_rab = 'disahkan',
    nilai_bantuan = case when coalesce(p_nilai, 0) > 0 then p_nilai else nilai_bantuan end
  where id = p;
end $$;

-- ---------- 5. Buka kunci: perencana boleh sampai pekerjaan lapangan mulai, sesudahnya hanya Team Leader ----------
create function public.lapangan_mulai(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select app.boleh_lihat_proyek(p) and app.lapangan_mulai(p)
$$;

create or replace function public.buka_kembali_rab(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_mulai boolean;
begin
  if not (app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya perencana proyek atau Team Leader yang bisa membuka kembali RAB' using errcode = '42501';
  end if;
  perform 1 from proyek where id = p for update;
  v_mulai := app.lapangan_mulai(p);
  if v_mulai and not app.tl_proyek(p) then
    raise exception 'Pekerjaan lapangan sudah mulai; perubahan lewat CCO atau minta Team Leader membuka RAB' using errcode = '42501';
  end if;
  delete from rab_item_komponen b using rab_item r where r.id = b.rab_item_id and r.proyek_id = p;
  -- Kurva S disusun dari RAB: sebelum lapangan mulai keduanya dibuka bersama supaya tidak ada jadwal sah dari RAB yang berubah
  update proyek set status_rab = 'draf', status_jadwal = case when v_mulai then status_jadwal else 'draf' end where id = p;
end $$;

create or replace function public.buka_kunci_jadwal(p uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya perencana proyek atau Team Leader yang bisa membuka kunci kurva S' using errcode = '42501';
  end if;
  perform 1 from proyek where id = p for update;
  if app.lapangan_mulai(p) and not app.tl_proyek(p) then
    raise exception 'Pekerjaan lapangan sudah mulai; perubahan lewat revisi jadwal atau minta Team Leader membuka kurva S' using errcode = '42501';
  end if;
  update proyek set status_jadwal = 'draf' where id = p;
end $$;

-- ---------- 6. Simpan perubahan lembar RAB (satu transaksi) ----------
-- data = { menu: [{id, baru?, urutan?, kategori?, nama?, jumlah?, satuan?, judul_draf?}],
--          item: [{id, baru?, menu_id?, urutan?, kelompok?, uraian?, satuan?, volume?, ahsp_id?, harga_manual?}],
--          hapus_item: [id], hapus_menu: [id] }
-- Hanya kolom yang dikirim yang diubah, supaya tidak menimpa perubahan orang lain di kolom lain. RLS tetap berlaku.
create function public.simpan_lembar_rab(p uuid, data jsonb) returns void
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
      if not found then raise exception 'Ruang sudah dihapus pengguna lain. Muat ulang halaman.' using errcode = 'P0002'; end if;
    end if;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(data -> 'item', '[]')) loop
    v_id := (x ->> 'id')::uuid;
    if coalesce((x ->> 'baru')::boolean, false) then
      insert into rab_item (id, proyek_id, menu_id, urutan, kelompok, uraian, satuan, volume, ahsp_id, harga_manual)
      values (v_id, p, (x ->> 'menu_id')::uuid, (x ->> 'urutan')::int, coalesce(x ->> 'kelompok', ''), x ->> 'uraian', x ->> 'satuan',
        (x ->> 'volume')::numeric, (x ->> 'ahsp_id')::uuid, (x ->> 'harga_manual')::bigint);
    else
      update rab_item i set
        menu_id = case when x ? 'menu_id' then (x ->> 'menu_id')::uuid else i.menu_id end,
        urutan = case when x ? 'urutan' then (x ->> 'urutan')::int else i.urutan end,
        kelompok = case when x ? 'kelompok' then x ->> 'kelompok' else i.kelompok end,
        uraian = case when x ? 'uraian' then x ->> 'uraian' else i.uraian end,
        satuan = case when x ? 'satuan' then x ->> 'satuan' else i.satuan end,
        volume = case when x ? 'volume' then (x ->> 'volume')::numeric else i.volume end,
        ahsp_id = case when x ? 'ahsp_id' then (x ->> 'ahsp_id')::uuid else i.ahsp_id end,
        harga_manual = case when x ? 'harga_manual' then (x ->> 'harga_manual')::bigint else i.harga_manual end
      where i.id = v_id and i.proyek_id = p;
      if not found then raise exception 'Baris sudah dihapus pengguna lain. Muat ulang halaman.' using errcode = 'P0002'; end if;
    end if;
  end loop;
  delete from rab_item i where i.proyek_id = p and i.id in (select t::uuid from jsonb_array_elements_text(coalesce(data -> 'hapus_item', '[]')) t);
  if exists (select 1 from rab_item i where i.proyek_id = p and i.menu_id in (select t::uuid from jsonb_array_elements_text(coalesce(data -> 'hapus_menu', '[]')) t)) then
    raise exception 'Ada pekerjaan baru dari pengguna lain di ruang ini. Muat ulang halaman.' using errcode = '40001';
  end if;
  delete from rab_menu m where m.proyek_id = p and m.id in (select t::uuid from jsonb_array_elements_text(coalesce(data -> 'hapus_menu', '[]')) t);
end $$;

-- ---------- 7. Impor menambah ruang di bawah isi yang sudah ada ----------
create or replace function public.impor_rab(p uuid, data jsonb) returns int
language plpgsql security invoker set search_path = public as $$
declare
  m jsonb;
  i jsonb;
  v_menu uuid[] := '{}';
  v_id uuid;
  v_ahsp uuid;
  v_kantor uuid;
  v_acuan uuid;
  v_urutan int;
  v_akhir int;
  v_jumlah int;
  n int := 0;
begin
  select kantor_id into v_kantor from proyek where id = p;
  if v_kantor is null then
    raise exception 'Proyek tidak ditemukan' using errcode = '42501';
  end if;
  select coalesce(max(urutan), 0) into v_akhir from rab_menu where proyek_id = p;
  select pustaka_id into v_acuan from rab_pengaturan where proyek_id = p;
  for m in select * from jsonb_array_elements(data -> 'menu') loop
    insert into rab_menu (proyek_id, urutan, kategori, nama, jumlah, satuan)
    values (p, v_akhir + coalesce(array_length(v_menu, 1), 0) + 1, m ->> 'kategori', m ->> 'nama', (m ->> 'jumlah')::int, m ->> 'satuan')
    returning id into v_id;
    v_menu := v_menu || v_id;
  end loop;
  for i in select * from jsonb_array_elements(data -> 'item') loop
    v_ahsp := null;
    if i ->> 'kode_ahsp' is not null then
      select a.id into v_ahsp from ahsp a join pustaka k on k.id = a.pustaka_id
      where a.kantor_id = v_kantor and a.kode = i ->> 'kode_ahsp'
        and (a.pustaka_id = v_acuan or k.jenis = 'custom')
      order by (a.pustaka_id = v_acuan) desc nulls last
      limit 1;
      if v_ahsp is null and v_acuan is null then
        select count(*) into v_jumlah from ahsp where kantor_id = v_kantor and kode = i ->> 'kode_ahsp';
        if v_jumlah > 1 then
          raise exception 'Kode AHSP % ada di beberapa pustaka. Pilih pustaka acuan RAB dulu', i ->> 'kode_ahsp';
        end if;
        select id into v_ahsp from ahsp where kantor_id = v_kantor and kode = i ->> 'kode_ahsp';
      end if;
      if v_ahsp is null then
        raise exception 'Kode AHSP % tidak ada di pustaka', i ->> 'kode_ahsp';
      end if;
    end if;
    v_id := v_menu[(i ->> 'menuIndex')::int + 1];
    select coalesce(max(urutan), 0) + 1 into v_urutan from rab_item where menu_id = v_id;
    insert into rab_item (proyek_id, menu_id, urutan, ahsp_id, uraian, satuan, volume, harga_manual, kelompok)
    values (p, v_id, v_urutan, v_ahsp, i ->> 'uraian', i ->> 'satuan', (i ->> 'volume')::numeric, (i ->> 'harga_manual')::bigint, left(coalesce(i ->> 'kelompok', ''), 250));
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.ajukan_rab(uuid, bigint), public.tarik_rab(uuid), public.kembalikan_rab(uuid, text),
  public.lapangan_mulai(uuid), public.simpan_lembar_rab(uuid, jsonb) from public, anon;
grant execute on function public.ajukan_rab(uuid, bigint), public.tarik_rab(uuid), public.kembalikan_rab(uuid, text),
  public.lapangan_mulai(uuid), public.simpan_lembar_rab(uuid, jsonb) to authenticated;
