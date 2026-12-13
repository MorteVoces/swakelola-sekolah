-- Rantai PBJ (pengadaan barang/jasa) per pembelian, sesuai "Bukti PBJ" klien:
-- (1) dokumen perencanaan, (2) hasil pembandingan, (3) negosiasi, (4) surat pemesanan,
-- (5) surat hasil pemeriksaan, (6) berita acara serah terima, (7) bukti pembayaran (tautan ke transaksi).
-- Penulis: Admin proyek atau TL; semua anggota proyek boleh membaca.

create table public.pbj (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  kategori text not null check (btrim(kategori) <> ''),
  tanggal_perencanaan date not null,
  spesifikasi text not null default '',
  waktu_serah date,
  lokasi_serah text not null default '',
  alokasi bigint not null default 0 check (alokasi >= 0),
  persyaratan text not null default '',
  penyedia_terpilih uuid,
  tanggal_negosiasi date,
  biaya_kirim bigint not null default 0 check (biaya_kirim >= 0),
  nomor_pemesanan text not null default '',
  tanggal_pemesanan date,
  tanggal_pemeriksaan date,
  pemeriksa text not null default '',
  tanggal_bast date,
  transaksi_id uuid,
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  unique (id, proyek_id),
  -- hapus transaksi melepas tautan bukti bayar saja (proyek_id tetap)
  foreign key (transaksi_id, proyek_id) references public.transaksi (id, proyek_id) on delete set null (transaksi_id)
);
create index pbj_proyek_idx on public.pbj (proyek_id, tanggal_perencanaan);
create index pbj_transaksi_idx on public.pbj (transaksi_id, proyek_id);
create index pbj_dibuat_oleh_idx on public.pbj (dibuat_oleh);

create table public.pbj_penyedia (
  id uuid primary key default gen_random_uuid(),
  pbj_id uuid not null,
  proyek_id uuid not null,
  urutan smallint not null default 1,
  nama text not null check (btrim(nama) <> ''),
  alamat text not null default '',
  estimasi_kirim text not null default '',
  foreign key (pbj_id, proyek_id) references public.pbj (id, proyek_id) on delete cascade,
  unique (id, pbj_id)
);
create index pbj_penyedia_fk_idx on public.pbj_penyedia (pbj_id, proyek_id);
create index pbj_penyedia_proyek_idx on public.pbj_penyedia (proyek_id);

alter table public.pbj add foreign key (penyedia_terpilih, id) references public.pbj_penyedia (id, pbj_id) on delete set null (penyedia_terpilih);
create index pbj_terpilih_idx on public.pbj (penyedia_terpilih, id);

create table public.pbj_item (
  id uuid primary key default gen_random_uuid(),
  pbj_id uuid not null,
  proyek_id uuid not null,
  urutan smallint not null default 1,
  nama text not null check (btrim(nama) <> ''),
  satuan text not null default '',
  jumlah numeric(14, 4) not null check (jumlah > 0),
  spesifikasi text not null default '',
  -- hasil pemeriksaan barang (kosong = belum diperiksa)
  sesuai boolean,
  kondisi_baik boolean,
  foreign key (pbj_id, proyek_id) references public.pbj (id, proyek_id) on delete cascade,
  unique (id, pbj_id)
);
create index pbj_item_fk_idx on public.pbj_item (pbj_id, proyek_id);
create index pbj_item_proyek_idx on public.pbj_item (proyek_id);

create table public.pbj_harga (
  item_id uuid not null,
  penyedia_id uuid not null,
  pbj_id uuid not null,
  proyek_id uuid not null,
  harga bigint not null check (harga >= 0),
  harga_nego bigint check (harga_nego >= 0),
  primary key (item_id, penyedia_id),
  foreign key (item_id, pbj_id) references public.pbj_item (id, pbj_id) on delete cascade,
  foreign key (penyedia_id, pbj_id) references public.pbj_penyedia (id, pbj_id) on delete cascade,
  foreign key (pbj_id, proyek_id) references public.pbj (id, proyek_id) on delete cascade
);
create index pbj_harga_penyedia_idx on public.pbj_harga (penyedia_id, pbj_id);
create index pbj_harga_item_idx on public.pbj_harga (item_id, pbj_id);
create index pbj_harga_fk_idx on public.pbj_harga (pbj_id, proyek_id);
create index pbj_harga_proyek_idx on public.pbj_harga (proyek_id);

do $$
declare t text;
begin
  foreach t in array array['pbj', 'pbj_penyedia', 'pbj_item', 'pbj_harga'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (proyek_id in (select app.proyek_terlihat()))', t || '_lihat', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (proyek_id in (select app.proyek_admin()))', t || '_tambah', t);
    execute format('create policy %I on public.%I for update to authenticated using (proyek_id in (select app.proyek_admin())) with check (proyek_id in (select app.proyek_admin()))', t || '_ubah', t);
    execute format('create policy %I on public.%I for delete to authenticated using (proyek_id in (select app.proyek_admin()))', t || '_hapus', t);
    execute format('create trigger riwayat after insert or update or delete on public.%I for each row execute function app.catat_riwayat(%L)', t,
      case t when 'pbj_harga' then 'item_id,penyedia_id' else 'id' end);
  end loop;
end $$;
create trigger jaga_pencatat before insert or update on public.pbj for each row execute function app.jaga_pencatat();

-- Simpan satu paket PBJ beserta penyedia, barang, dan harga dalam satu transaksi database.
-- Id anak dibuat di klien sehingga kirim ulang tidak menggandakan.
create function public.simpan_pbj(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  v_proyek uuid := (p ->> 'proyek_id')::uuid;
begin
  insert into pbj (id, proyek_id, kategori, tanggal_perencanaan, spesifikasi, waktu_serah, lokasi_serah, alokasi, persyaratan,
    tanggal_negosiasi, biaya_kirim, nomor_pemesanan, tanggal_pemesanan, tanggal_pemeriksaan, pemeriksa, tanggal_bast, transaksi_id)
  values (v_id, v_proyek, p ->> 'kategori', (p ->> 'tanggal_perencanaan')::date, coalesce(p ->> 'spesifikasi', ''),
    (p ->> 'waktu_serah')::date, coalesce(p ->> 'lokasi_serah', ''), coalesce((p ->> 'alokasi')::bigint, 0), coalesce(p ->> 'persyaratan', ''),
    (p ->> 'tanggal_negosiasi')::date, coalesce((p ->> 'biaya_kirim')::bigint, 0), coalesce(p ->> 'nomor_pemesanan', ''),
    (p ->> 'tanggal_pemesanan')::date, (p ->> 'tanggal_pemeriksaan')::date, coalesce(p ->> 'pemeriksa', ''), (p ->> 'tanggal_bast')::date,
    (p ->> 'transaksi_id')::uuid)
  on conflict (id) do update set kategori = excluded.kategori, tanggal_perencanaan = excluded.tanggal_perencanaan,
    spesifikasi = excluded.spesifikasi, waktu_serah = excluded.waktu_serah, lokasi_serah = excluded.lokasi_serah,
    alokasi = excluded.alokasi, persyaratan = excluded.persyaratan, tanggal_negosiasi = excluded.tanggal_negosiasi,
    biaya_kirim = excluded.biaya_kirim, nomor_pemesanan = excluded.nomor_pemesanan, tanggal_pemesanan = excluded.tanggal_pemesanan,
    tanggal_pemeriksaan = excluded.tanggal_pemeriksaan, pemeriksa = excluded.pemeriksa, tanggal_bast = excluded.tanggal_bast,
    transaksi_id = excluded.transaksi_id, penyedia_terpilih = null;

  delete from pbj_penyedia where pbj_id = v_id;
  delete from pbj_item where pbj_id = v_id;
  insert into pbj_penyedia (id, pbj_id, proyek_id, urutan, nama, alamat, estimasi_kirim)
  select (e ->> 'id')::uuid, v_id, v_proyek, coalesce((e ->> 'urutan')::smallint, 1), e ->> 'nama', coalesce(e ->> 'alamat', ''), coalesce(e ->> 'estimasi_kirim', '')
  from jsonb_array_elements(coalesce(p -> 'penyedia', '[]')) e;
  insert into pbj_item (id, pbj_id, proyek_id, urutan, nama, satuan, jumlah, spesifikasi, sesuai, kondisi_baik)
  select (e ->> 'id')::uuid, v_id, v_proyek, coalesce((e ->> 'urutan')::smallint, 1), e ->> 'nama', coalesce(e ->> 'satuan', ''),
    (e ->> 'jumlah')::numeric, coalesce(e ->> 'spesifikasi', ''), (e ->> 'sesuai')::boolean, (e ->> 'kondisi_baik')::boolean
  from jsonb_array_elements(coalesce(p -> 'item', '[]')) e;
  insert into pbj_harga (item_id, penyedia_id, pbj_id, proyek_id, harga, harga_nego)
  select (i ->> 'id')::uuid, (h ->> 'penyedia_id')::uuid, v_id, v_proyek, (h ->> 'harga')::bigint, (h ->> 'harga_nego')::bigint
  from jsonb_array_elements(coalesce(p -> 'item', '[]')) i, jsonb_array_elements(coalesce(i -> 'harga', '[]')) h;

  update pbj set penyedia_terpilih = (p ->> 'penyedia_terpilih')::uuid where id = v_id and p ->> 'penyedia_terpilih' is not null;
  return v_id;
end $$;
revoke all on function public.simpan_pbj(jsonb) from public, anon;
grant execute on function public.simpan_pbj(jsonb) to authenticated;
