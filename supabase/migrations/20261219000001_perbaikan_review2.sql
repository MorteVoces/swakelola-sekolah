-- Perbaikan temuan review akhir tahap A–D (13 Des 2026).

-- C1. Riwayat plafon & pengeluaran aktual hanya terbaca Admin/TL (sama dengan tabel aslinya).
drop policy riwayat_lihat on public.riwayat;
create policy riwayat_lihat on public.riwayat for select to authenticated
  using (
    case when tabel in ('pelaksana', 'pengeluaran_aktual')
      then proyek_id in (select app.proyek_admin())
        or (proyek_id is null and (select app.is_team_leader()) and kantor_id = (select app.kantor_saya()))
      else proyek_id in (select app.proyek_terlihat())
        or ((select app.is_team_leader()) and kantor_id = (select app.kantor_saya()))
        or (proyek_id is null and kantor_id = (select app.kantor_saya()))
    end
  );

-- C2. Item CCO tidak boleh pindah CCO/proyek; CCO asal maupun tujuan yang disetujui terkunci.
create or replace function app.jaga_cco_item() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.cco_id <> old.cco_id or new.proyek_id <> old.proyek_id) then
    raise exception 'Item CCO tidak bisa dipindah ke CCO lain' using errcode = '42501';
  end if;
  if auth.uid() is not null
     and exists (select 1 from cco where id in (new.cco_id, old.cco_id) and status = 'disetujui')
     and not (tg_op = 'DELETE' and (app.tl_proyek(old.proyek_id) or not exists (select 1 from proyek where id = old.proyek_id))) then
    raise exception 'CCO sudah disetujui dan terkunci' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

-- I1. Mode demo hanya di kantor yang ditandai demo (data dummy), supaya akun demo tidak memegang hak TL di kantor sungguhan.
alter table public.kantor add column demo boolean not null default false;
create or replace function public.demo_ganti_mode(p_mode text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_kantor uuid;
begin
  select u.kantor_id into v_kantor from pengguna u join kantor k on k.id = u.kantor_id where u.id = v_uid and u.demo and u.aktif;
  if v_kantor is null then
    raise exception 'Hanya akun demo yang bisa berganti mode' using errcode = '42501';
  end if;
  if not exists (select 1 from kantor where id = v_kantor and demo) then
    raise exception 'Mode demo hanya bisa dipakai di kantor demo' using errcode = '42501';
  end if;
  if p_mode not in ('team_leader', 'perencana', 'pengawas', 'admin') then
    raise exception 'Mode % tidak dikenal', p_mode;
  end if;
  update pengguna set team_leader = (p_mode = 'team_leader') where id = v_uid;
  delete from penugasan t using proyek p where t.pengguna_id = v_uid and p.id = t.proyek_id and p.kantor_id = v_kantor;
  if p_mode <> 'team_leader' then
    insert into penugasan (proyek_id, pengguna_id, jabatan, dibuat_oleh)
    select id, v_uid, p_mode, v_uid from proyek where kantor_id = v_kantor;
  end if;
end $$;

-- I4. Satu laporan per tanggal tanpa menimpa diam-diam: tanggal ikut berpindah bila diubah,
-- dan kiriman yang bentrok dengan laporan lain di tanggal itu ditolak (kode 23505 = data, bukan jaringan).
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
  insert into laporan_harian (id, proyek_id, tanggal, cuaca_pagi, cuaca_siang, cuaca_sore, catatan, kendala)
  values (v_id, v_proyek, v_tanggal, p ->> 'cuaca_pagi', p ->> 'cuaca_siang', p ->> 'cuaca_sore',
    coalesce(p ->> 'catatan', ''), coalesce(p ->> 'kendala', ''))
  on conflict (id) do update set tanggal = excluded.tanggal, cuaca_pagi = excluded.cuaca_pagi, cuaca_siang = excluded.cuaca_siang,
    cuaca_sore = excluded.cuaca_sore, catatan = excluded.catatan, kendala = excluded.kendala;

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

-- I8. CCO beserta itemnya disimpan dalam satu transaksi.
create function public.simpan_cco(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  v_proyek uuid := (p ->> 'proyek_id')::uuid;
begin
  insert into cco (id, proyek_id, nomor, tanggal, alasan)
  values (v_id, v_proyek, coalesce(p ->> 'nomor', ''), (p ->> 'tanggal')::date, coalesce(p ->> 'alasan', ''))
  on conflict (id) do update set nomor = excluded.nomor, tanggal = excluded.tanggal, alasan = excluded.alasan;
  delete from cco_item where cco_id = v_id;
  insert into cco_item (cco_id, proyek_id, rab_item_id, uraian, satuan, volume_semula, volume_menjadi, harga_satuan)
  select v_id, v_proyek, (e ->> 'rab_item_id')::uuid, e ->> 'uraian', e ->> 'satuan', (e ->> 'volume_semula')::numeric,
    (e ->> 'volume_menjadi')::numeric, (e ->> 'harga_satuan')::bigint
  from jsonb_array_elements(coalesce(p -> 'item', '[]')) e;
  return v_id;
end $$;
revoke all on function public.simpan_cco(jsonb) from public, anon;
grant execute on function public.simpan_cco(jsonb) to authenticated;

-- I12. Item RAB dengan realisasi harian atau hasil MC 0% tidak boleh terhapus diam-diam.
-- NO ACTION (bukan RESTRICT) supaya hapus proyek — yang menghapus keduanya berantai — tetap jalan.
alter table public.harian_kegiatan drop constraint harian_kegiatan_rab_item_id_proyek_id_fkey,
  add constraint harian_kegiatan_rab_item_id_proyek_id_fkey foreign key (rab_item_id, proyek_id) references public.rab_item (id, proyek_id);
alter table public.mc0_item drop constraint mc0_item_rab_item_id_proyek_id_fkey,
  add constraint mc0_item_rab_item_id_proyek_id_fkey foreign key (rab_item_id, proyek_id) references public.rab_item (id, proyek_id);
