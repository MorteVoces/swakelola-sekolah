-- Hasil audit 24 Des 2026: pekerjaan baru dari CCO masuk ke pelaksanaan, batas tanggal laporan harian, arsip proyek,
-- dan bahan PBJ yang tercatat ke Logistik. Hanya menambah kolom dan penjagaan; isi RAB yang sudah ada tidak diubah.

-- ---------- 1. Pekerjaan baru dari CCO ----------
-- Bangunan tempat pekerjaan baru; kosong (usulan lama) = bangunan pertama yang bukan Management.
alter table public.cco_item add column menu_id uuid references public.rab_menu (id) on delete set null;
create index cco_item_menu_idx on public.cco_item (menu_id);

-- Baris pelaksanaan milik pekerjaan CCO: volume RAB-nya 0 (nilai RAB awal tetap), volume kontraknya dari CCO.
alter table public.rab_item add column cco_item_id uuid references public.cco_item (id) on delete cascade;
create unique index rab_item_cco_item_key on public.rab_item (cco_item_id);
comment on column public.rab_item.cco_item_id is 'Terisi = pekerjaan baru dari CCO yang disetujui (dibuat otomatis, bukan bagian RAB awal).';

create or replace function app.jaga_rab_draf() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_proyek uuid := case when tg_op = 'DELETE' then old.proyek_id else new.proyek_id end;
  v_status text;
  v_diajukan timestamptz;
begin
  if tg_table_name = 'rab_item' then
    -- Baris CCO hanya dibuat/dihapus oleh persetujuan atau penghapusan CCO (pemicu di dalam pemicu).
    if tg_op = 'INSERT' and new.cco_item_id is not null then
      if pg_trigger_depth() > 1 or auth.uid() is null then return new; end if;
      raise exception 'Pekerjaan CCO dibuat otomatis saat CCO disetujui' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.cco_item_id is distinct from old.cco_item_id and auth.uid() is not null then
      raise exception 'Pekerjaan CCO tidak bisa dipindah' using errcode = '42501';
    end if;
    if tg_op = 'DELETE' and old.cco_item_id is not null and pg_trigger_depth() > 1 then return old; end if;
  end if;
  select status_rab, rab_diajukan_pada into v_status, v_diajukan from proyek where id = v_proyek for share;
  if found and v_status <> 'draf' then
    raise exception 'RAB sudah disahkan; buka kembali dulu untuk mengubah' using errcode = '55000';
  end if;
  if found and v_diajukan is not null then
    raise exception 'RAB sedang menunggu dicek; tarik kembali dulu untuk mengubah' using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

/* Buat baris pelaksanaan dan jadwalnya untuk pekerjaan baru di satu CCO. Aman dipanggil ulang. */
create function app.terapkan_cco(c uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  k record;
  v_mulai date;
  v_durasi int;
  v_n int;
  v_awal int;
begin
  select x.id, x.proyek_id, x.tanggal, x.nomor into k from cco x where x.id = c and x.status = 'disetujui';
  if not found then return; end if;
  insert into rab_item (proyek_id, menu_id, urutan, kelompok, uraian, satuan, volume, harga_manual, cco_item_id)
  select i.proyek_id, m.id,
    900000 + (select count(*) from rab_item r where r.proyek_id = i.proyek_id and r.cco_item_id is not null)::int + row_number() over (order by i.uraian, i.id)::int,
    left('Pekerjaan tambah' || case when btrim(k.nomor) <> '' then ' (' || btrim(k.nomor) || ')' else '' end, 250),
    i.uraian, i.satuan, 0, i.harga_satuan, i.id
  from cco_item i
  cross join lateral (
    select x.id from rab_menu x where x.proyek_id = i.proyek_id
    order by (x.id = i.menu_id) desc nulls last, (x.kategori = 'management'), x.urutan limit 1
  ) m
  where i.cco_id = c and i.rab_item_id is null
    and not exists (select 1 from rab_item r where r.cco_item_id = i.id);

  -- Jadwal awal: rata dari minggu CCO sampai minggu terakhir, supaya rencana tetap mencapai 100%. Bisa diubah lewat revisi jadwal.
  select tanggal_mulai, coalesce(durasi_hari, 120) into v_mulai, v_durasi from proyek where id = k.proyek_id;
  if v_mulai is null or not exists (select 1 from jadwal_item where proyek_id = k.proyek_id) then return; end if;
  v_n := greatest(1, ceil(v_durasi / 7.0)::int);
  v_awal := least(v_n, greatest(1, floor((k.tanggal - v_mulai) / 7.0)::int + 1));
  insert into jadwal_item (proyek_id, rab_item_id, minggu_mulai, minggu_selesai)
  select r.proyek_id, r.id, v_awal, v_n from rab_item r join cco_item i on i.id = r.cco_item_id
  where i.cco_id = c and not exists (select 1 from jadwal_item j where j.rab_item_id = r.id);
end $$;
revoke all on function app.terapkan_cco(uuid) from public, anon, authenticated;

create function app.cco_disetujui() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'disetujui' and old.status is distinct from 'disetujui' then perform app.terapkan_cco(new.id); end if;
  return null;
end $$;
revoke all on function app.cco_disetujui() from public, anon, authenticated;
create trigger cco_disetujui after update of status on public.cco for each row execute function app.cco_disetujui();

create or replace function public.simpan_cco(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  v_proyek uuid := (p ->> 'proyek_id')::uuid;
begin
  if exists (select 1 from jsonb_array_elements(coalesce(p -> 'item', '[]')) e
    where e ->> 'menu_id' is not null and not exists (select 1 from rab_menu m where m.id = (e ->> 'menu_id')::uuid and m.proyek_id = v_proyek)) then
    raise exception 'Bangunan tidak ada di proyek ini' using errcode = '23503';
  end if;
  insert into cco (id, proyek_id, nomor, tanggal, alasan)
  values (v_id, v_proyek, coalesce(p ->> 'nomor', ''), (p ->> 'tanggal')::date, coalesce(p ->> 'alasan', ''))
  on conflict (id) do update set nomor = excluded.nomor, tanggal = excluded.tanggal, alasan = excluded.alasan;
  delete from cco_item where cco_id = v_id;
  insert into cco_item (cco_id, proyek_id, rab_item_id, menu_id, uraian, satuan, volume_semula, volume_menjadi, harga_satuan)
  select v_id, v_proyek, (e ->> 'rab_item_id')::uuid, (e ->> 'menu_id')::uuid, e ->> 'uraian', e ->> 'satuan', (e ->> 'volume_semula')::numeric,
    (e ->> 'volume_menjadi')::numeric, (e ->> 'harga_satuan')::bigint
  from jsonb_array_elements(coalesce(p -> 'item', '[]')) e;
  return v_id;
end $$;

-- Pekerjaan CCO berharga ketik; bukan alasan menolak "Minta dicek" bila RAB dibuka lagi oleh Team Leader.
do $$
declare
  v_def text := pg_get_functiondef('public.ajukan_rab(uuid, bigint)'::regprocedure);
  v_baru text;
begin
  v_baru := replace(v_def, 'where proyek_id = p and ahsp_id is null', 'where proyek_id = p and cco_item_id is null and ahsp_id is null');
  if v_baru = v_def then raise exception 'ajukan_rab berubah; sesuaikan migrasi ini'; end if;
  execute v_baru;
end $$;

/* RAB yang dibuka lagi bisa kehilangan bangunan (beserta baris CCO di dalamnya); saat dikunci lagi baris itu dibuat ulang. */
create function app.rab_dikunci_terapkan_cco() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status_rab = 'disahkan' and old.status_rab is distinct from 'disahkan' then
    perform app.terapkan_cco(id) from cco where proyek_id = new.id and status = 'disetujui' order by tanggal, dibuat_pada;
  end if;
  return null;
end $$;
revoke all on function app.rab_dikunci_terapkan_cco() from public, anon, authenticated;
create trigger rab_dikunci_terapkan_cco after update of status_rab on public.proyek for each row execute function app.rab_dikunci_terapkan_cco();

-- CCO yang sudah disetujui sebelum migrasi ini
select app.terapkan_cco(id) from public.cco where status = 'disetujui' order by tanggal, dibuat_pada;

-- ---------- 2. Laporan harian: tanggal masuk akal dan RAB sudah dikunci ----------
-- Hanya diperiksa saat laporan dibuat atau tanggalnya dipindah; laporan lama tetap bisa diperbaiki.
create function app.jaga_tanggal_harian() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_mulai date;
  v_status text;
begin
  if auth.uid() is null or (tg_op = 'UPDATE' and new.tanggal = old.tanggal) then return new; end if;
  -- Kiriman ulang laporan yang sudah ada (insert … on conflict do update) bukan laporan baru.
  if tg_op = 'INSERT' and exists (select 1 from laporan_harian where id = new.id and tanggal = new.tanggal) then return new; end if;
  select tanggal_mulai, status_rab into v_mulai, v_status from proyek where id = new.proyek_id;
  if new.tanggal > (now() at time zone 'Asia/Jayapura')::date then
    raise exception 'Tanggal laporan belum tiba' using errcode = '22023';
  end if;
  if v_mulai is not null and new.tanggal < v_mulai then
    raise exception 'Tanggal laporan sebelum tanggal mulai proyek (%)', to_char(v_mulai, 'DD-MM-YYYY') using errcode = '22023';
  end if;
  if tg_op = 'INSERT' and v_status = 'draf' and not app.lapangan_mulai(new.proyek_id) then
    raise exception 'RAB belum dikunci, jadi laporan harian belum bisa diisi' using errcode = '55000';
  end if;
  return new;
end $$;
revoke all on function app.jaga_tanggal_harian() from public, anon, authenticated;
create trigger jaga_tanggal_harian before insert or update of tanggal on public.laporan_harian
  for each row execute function app.jaga_tanggal_harian();

-- ---------- 3. Arsip proyek ----------
alter table public.proyek add column diarsipkan_pada timestamptz;
grant update (diarsipkan_pada) on public.proyek to authenticated;
comment on column public.proyek.diarsipkan_pada is 'Terisi = disembunyikan dari daftar proyek. Isinya tidak berubah dan bisa dikembalikan.';

-- ---------- 4. PBJ ke Logistik ----------
alter table public.material_mutasi add column pbj_id uuid references public.pbj (id) on delete set null;
create index material_mutasi_pbj_idx on public.material_mutasi (pbj_id);
