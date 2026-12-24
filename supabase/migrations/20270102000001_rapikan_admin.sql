-- Rapihan admin sebelum dokumen dibakukan:
-- (1) tutup buku per bulan, (2) nomor bukti pengeluaran tidak dobel, (3) upah & transport masuk buku kas lewat satu pintu,
-- (4) nomor setoran pajak (NTPN) dan berkas nota menempel pada transaksi.
-- Hanya menambah: tidak ada baris lama yang diubah atau dihapus.

-- ---------- 1. Tutup buku ----------
-- Satu baris per bulan yang ditutup; kuncinya berlaku untuk semua tanggal sampai akhir bulan terakhir yang ditutup.
create table public.tutup_buku (
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  bulan date not null check (extract(day from bulan) = 1),
  ditutup_oleh uuid references public.pengguna (id) default auth.uid(),
  ditutup_pada timestamptz not null default now(),
  primary key (proyek_id, bulan)
);
create index tutup_buku_oleh_idx on public.tutup_buku (ditutup_oleh);
alter table public.tutup_buku enable row level security;
revoke all on public.tutup_buku from anon, authenticated;
grant select on public.tutup_buku to authenticated;
create policy tutup_buku_lihat on public.tutup_buku for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create trigger riwayat after insert or update or delete on public.tutup_buku for each row execute function app.catat_riwayat('proyek_id,bulan');

-- Kunci per proyek: tutup buku (eksklusif) tidak berpapasan dengan pencatatan yang sedang berjalan (bersama).
create function app.kunci_buku(p uuid) returns bigint language sql immutable set search_path = '' as $$ select hashtextextended('buku:' || p::text, 0) $$;
revoke all on function app.kunci_buku(uuid) from public, anon, authenticated;

create function app.buku_ditutup_sampai(p uuid) returns date
language sql stable security definer set search_path = public as $$
  select (max(bulan) + interval '1 month' - interval '1 day')::date from tutup_buku where proyek_id = p
$$;
revoke all on function app.buku_ditutup_sampai(uuid) from public, anon, authenticated;

/* Menolak bila salah satu tanggal jatuh di bulan yang sudah ditutup. Proyek yang sedang dihapus (cascade) dilewati. */
create function app.jaga_buku(p uuid, variadic p_tanggal date[]) returns void
language plpgsql security definer set search_path = public as $$
declare v_sampai date;
begin
  if auth.uid() is null or not exists (select 1 from proyek where id = p) then return; end if;
  perform pg_advisory_xact_lock_shared(app.kunci_buku(p));
  v_sampai := app.buku_ditutup_sampai(p);
  if v_sampai is not null and exists (select 1 from unnest(p_tanggal) t where t <= v_sampai) then
    raise exception 'Buku sampai % sudah ditutup, jadi catatannya tidak bisa diubah. Team Leader bisa membukanya lagi di Tutup buku.', to_char(v_sampai, 'DD-MM-YYYY')
      using errcode = '55000';
  end if;
end $$;
revoke all on function app.jaga_buku(uuid, date[]) from public, anon, authenticated;

create function public.tutup_buku(p_proyek uuid, p_bulan date) returns void
language plpgsql security definer set search_path = public as $$
declare v_awal date;
begin
  if auth.uid() is null or p_proyek not in (select app.proyek_admin()) then
    raise exception 'Hanya Admin proyek atau Team Leader yang bisa menutup buku' using errcode = '42501';
  end if;
  p_bulan := date_trunc('month', p_bulan)::date;
  if (p_bulan + interval '1 month' - interval '1 day')::date > (now() at time zone 'Asia/Jayapura')::date then
    raise exception 'Bulan itu belum selesai, jadi bukunya belum bisa ditutup' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(app.kunci_buku(p_proyek));
  -- Bulan-bulan sebelumnya ikut ditutup, karena saldonya menjadi saldo awal bulan ini.
  select least(p_bulan, date_trunc('month', min(tanggal))::date) into v_awal from transaksi where proyek_id = p_proyek;
  insert into tutup_buku (proyek_id, bulan, ditutup_oleh)
  select p_proyek, b::date, auth.uid() from generate_series(coalesce(v_awal, p_bulan)::timestamp, p_bulan::timestamp, interval '1 month') b
  on conflict (proyek_id, bulan) do nothing;
end $$;
revoke all on function public.tutup_buku(uuid, date) from public, anon;
grant execute on function public.tutup_buku(uuid, date) to authenticated;

create function public.buka_buku(p_proyek uuid, p_bulan date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_proyek not in (select app.proyek_tl()) then
    raise exception 'Hanya Team Leader yang bisa membuka buku yang sudah ditutup' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(app.kunci_buku(p_proyek));
  p_bulan := date_trunc('month', p_bulan)::date;
  if exists (select 1 from tutup_buku where proyek_id = p_proyek and bulan > p_bulan) then
    raise exception 'Buka dulu bulan sesudahnya' using errcode = '22023';
  end if;
  delete from tutup_buku where proyek_id = p_proyek and bulan = p_bulan;
end $$;
revoke all on function public.buka_buku(uuid, date) from public, anon;
grant execute on function public.buka_buku(uuid, date) to authenticated;

-- ---------- 2. Upah & transport terhubung ke buku kas ----------
-- Pembayaran upah harian satu periode = satu transaksi. Hapus transaksinya = pembayarannya batal.
create table public.bayar_upah (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  dari date not null,
  sampai date not null,
  transaksi_id uuid not null unique,
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  check (sampai >= dari),
  foreign key (transaksi_id, proyek_id) references public.transaksi (id, proyek_id) on delete cascade
);
create index bayar_upah_proyek_idx on public.bayar_upah (proyek_id, dari);
create index bayar_upah_transaksi_idx on public.bayar_upah (transaksi_id, proyek_id);
create index bayar_upah_dibuat_oleh_idx on public.bayar_upah (dibuat_oleh);
alter table public.bayar_upah enable row level security;
revoke all on public.bayar_upah from anon, authenticated;
-- Ditulis hanya lewat catat_upah(), supaya nominal transaksi selalu sama dengan daftar hari kerjanya.
grant select on public.bayar_upah to authenticated;
create policy bayar_upah_lihat on public.bayar_upah for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create trigger riwayat after insert or update or delete on public.bayar_upah for each row execute function app.catat_riwayat('id');

alter table public.transport add column transaksi_id uuid unique;
alter table public.transport add foreign key (transaksi_id, proyek_id) references public.transaksi (id, proyek_id) on delete set null (transaksi_id);
create index transport_transaksi_idx on public.transport (transaksi_id, proyek_id);

create function app.transaksi_terkait(t uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from bayar_upah where transaksi_id = t) then 'daftar upah'
    when exists (select 1 from transport where transaksi_id = t) then 'daftar transport' end
$$;
revoke all on function app.transaksi_terkait(uuid) from public, anon, authenticated;

-- ---------- 3. Penjaga ----------
-- Semua penjaga AFTER ROW: simpan_transaksi memakai insert … on conflict, sehingga BEFORE INSERT juga menyala pada perubahan.
create function app.jaga_transaksi() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_terkait text;
begin
  if tg_op = 'DELETE' then
    perform app.jaga_buku(old.proyek_id, old.tanggal);
    return null;
  end if;
  if tg_op = 'UPDATE' and to_jsonb(new) = to_jsonb(old) then return null; end if;
  if tg_op = 'UPDATE' then
    perform app.jaga_buku(new.proyek_id, old.tanggal, new.tanggal);
    if (new.nominal, new.jenis, new.kategori) is distinct from (old.nominal, old.jenis, old.kategori) then
      v_terkait := app.transaksi_terkait(new.id);
      if v_terkait is not null then
        raise exception 'Nominal dan kategorinya mengikuti %. Hapus transaksinya dulu bila daftarnya salah, lalu catat ulang.', v_terkait using errcode = '55000';
      end if;
    end if;
  else
    perform app.jaga_buku(new.proyek_id, new.tanggal);
  end if;
  if auth.uid() is not null and new.tanggal > (now() at time zone 'Asia/Jayapura')::date and (tg_op = 'INSERT' or new.tanggal <> old.tanggal) then
    raise exception 'Tanggal transaksi belum tiba' using errcode = '22023';
  end if;
  return null;
end $$;
revoke all on function app.jaga_transaksi() from public, anon, authenticated;
create trigger jaga_transaksi after insert or update or delete on public.transaksi for each row execute function app.jaga_transaksi();

-- Pajak yang dipungut di bulan tertutup tetap bisa ditandai disetor di bulan berikutnya; NTPN boleh dilengkapi kapan saja.
alter table public.transaksi_pajak add column ntpn text not null default '' check (length(ntpn) <= 40);
create function app.jaga_transaksi_pajak() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_baris transaksi_pajak := case when tg_op = 'DELETE' then old else new end;
  v_tanggal date;
begin
  select tanggal into v_tanggal from transaksi where id = v_baris.transaksi_id;
  if v_tanggal is null then return null; end if; -- transaksinya ikut terhapus dan sudah diperiksa di sana
  if tg_op = 'UPDATE' then
    if (new.jenis, new.nominal) is distinct from (old.jenis, old.nominal) then
      perform app.jaga_buku(new.proyek_id, v_tanggal, old.disetor_pada, new.disetor_pada);
    elsif new.disetor_pada is distinct from old.disetor_pada then
      perform app.jaga_buku(new.proyek_id, old.disetor_pada, new.disetor_pada);
    end if;
  else
    perform app.jaga_buku(v_baris.proyek_id, v_tanggal, v_baris.disetor_pada);
  end if;
  return null;
end $$;
revoke all on function app.jaga_transaksi_pajak() from public, anon, authenticated;
create trigger jaga_transaksi_pajak after insert or update or delete on public.transaksi_pajak for each row execute function app.jaga_transaksi_pajak();

create function app.upah_sudah_dibayar(p uuid, t date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bayar_upah where proyek_id = p and t between dari and sampai)
$$;
revoke all on function app.upah_sudah_dibayar(uuid, date) from public, anon, authenticated;

create function app.jaga_hari_kerja() returns trigger
language plpgsql security definer set search_path = public as $$
declare v hari_kerja := case when tg_op = 'DELETE' then old else new end;
begin
  if auth.uid() is null or (tg_op = 'UPDATE' and to_jsonb(new) = to_jsonb(old)) or not exists (select 1 from proyek where id = v.proyek_id) then return null; end if;
  perform app.jaga_buku(v.proyek_id, v.tanggal, case when tg_op = 'UPDATE' then old.tanggal end);
  perform pg_advisory_xact_lock_shared(app.kunci_buku(v.proyek_id));
  if app.upah_sudah_dibayar(v.proyek_id, v.tanggal) or (tg_op = 'UPDATE' and app.upah_sudah_dibayar(v.proyek_id, old.tanggal)) then
    raise exception 'Upah tanggal % sudah dibayar. Hapus dulu transaksi pembayarannya bila hari kerjanya salah.', to_char(v.tanggal, 'DD-MM-YYYY') using errcode = '55000';
  end if;
  return null;
end $$;
revoke all on function app.jaga_hari_kerja() from public, anon, authenticated;
create trigger jaga_hari_kerja after insert or update or delete on public.hari_kerja for each row execute function app.jaga_hari_kerja();

create function app.jaga_upah_pekerja() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and exists (
    select 1 from hari_kerja h where h.pekerja_id = new.id
      and (app.upah_sudah_dibayar(new.proyek_id, h.tanggal) or h.tanggal <= app.buku_ditutup_sampai(new.proyek_id))) then
    raise exception 'Upah % sudah pernah dibayar dengan tarif lama. Tambahkan sebagai pekerja baru dengan tarif barunya.', new.nama using errcode = '55000';
  end if;
  return null;
end $$;
revoke all on function app.jaga_upah_pekerja() from public, anon, authenticated;
create trigger jaga_upah_pekerja after update on public.pekerja for each row when (new.upah_harian <> old.upah_harian) execute function app.jaga_upah_pekerja();

create function app.jaga_transport() returns trigger
language plpgsql security definer set search_path = public as $$
declare v transport := case when tg_op = 'DELETE' then old else new end;
begin
  if tg_op = 'UPDATE' and to_jsonb(new) - 'transaksi_id' = to_jsonb(old) - 'transaksi_id' then return null; end if;
  perform app.jaga_buku(v.proyek_id, v.tanggal, case when tg_op = 'UPDATE' then old.tanggal end);
  if auth.uid() is not null and tg_op <> 'INSERT' and exists (select 1 from transaksi where id = old.transaksi_id) and exists (select 1 from proyek where id = old.proyek_id) then
    raise exception 'Transport ini sudah tercatat di buku kas. Hapus dulu transaksinya di tab Transaksi.' using errcode = '55000';
  end if;
  return null;
end $$;
revoke all on function app.jaga_transport() from public, anon, authenticated;
create trigger jaga_transport after insert or update or delete on public.transport for each row execute function app.jaga_transport();

create function app.jaga_transport_penerima() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v transport_penerima := case when tg_op = 'DELETE' then old else new end;
  t transport;
begin
  select * into t from transport where id = v.transport_id;
  if not found then return null; end if;
  perform app.jaga_buku(t.proyek_id, t.tanggal);
  if auth.uid() is not null and t.transaksi_id is not null then
    raise exception 'Transport ini sudah tercatat di buku kas. Hapus dulu transaksinya di tab Transaksi.' using errcode = '55000';
  end if;
  return null;
end $$;
revoke all on function app.jaga_transport_penerima() from public, anon, authenticated;
create trigger jaga_transport_penerima after insert or update or delete on public.transport_penerima for each row execute function app.jaga_transport_penerima();

-- ---------- 4. Nomor bukti pengeluaran tidak dobel dalam satu proyek ----------
-- Penjaga, bukan indeks unik: nomor dobel yang terlanjur ada tidak menghalangi migrasi dan tetap bisa diperbaiki.
create function app.jaga_nomor_bukti() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_nomor text;
  v_lain text;
begin
  if auth.uid() is null or (tg_op = 'UPDATE' and (new.nomor_bukti, new.jenis) = (old.nomor_bukti, old.jenis)) then return null; end if;
  -- Isi terkini: pada perubahan serempak pemeriksaan ditunda sampai semua baris selesai diubah.
  select btrim(nomor_bukti) into v_nomor from transaksi where id = new.id and jenis = 'keluar';
  if coalesce(v_nomor, '') = '' then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('nomor:' || new.proyek_id::text, 0));
  select uraian into v_lain from transaksi
  where proyek_id = new.proyek_id and jenis = 'keluar' and id <> new.id and lower(btrim(nomor_bukti)) = lower(v_nomor) limit 1;
  if found then raise exception 'Nomor bukti % sudah dipakai untuk "%"', v_nomor, v_lain using errcode = '23505'; end if;
  return null;
end $$;
revoke all on function app.jaga_nomor_bukti() from public, anon, authenticated;
create constraint trigger nomor_bukti_unik after insert or update on public.transaksi
  deferrable initially immediate for each row execute function app.jaga_nomor_bukti();

-- Mengatur ulang beberapa nomor sekaligus (mengisi yang kosong, mengurutkan menurut tanggal).
create function public.atur_nomor_bukti(p_proyek uuid, p jsonb) returns integer
language plpgsql security invoker set search_path = public as $$
declare v_n integer;
begin
  set constraints public.nomor_bukti_unik deferred;
  update transaksi t set nomor_bukti = btrim(e.nomor)
  from jsonb_to_recordset(p) as e (id uuid, nomor text)
  where t.id = e.id and t.proyek_id = p_proyek and t.jenis = 'keluar' and btrim(e.nomor) <> '';
  get diagnostics v_n = row_count;
  set constraints public.nomor_bukti_unik immediate;
  if v_n <> jsonb_array_length(p) then raise exception 'Sebagian transaksi sudah berubah. Muat ulang halaman lalu coba lagi.' using errcode = '40001'; end if;
  return v_n;
end $$;
revoke all on function public.atur_nomor_bukti(uuid, jsonb) from public, anon;
grant execute on function public.atur_nomor_bukti(uuid, jsonb) to authenticated;

-- ---------- 5. Mencatat upah & transport ----------
/* Transaksi untuk daftar upah/transport: memakai transaksi yang sudah ada (nominal harus sama) atau membuat yang baru. */
create function app.transaksi_daftar(p jsonb, p_proyek uuid, p_kategori text, p_total bigint, p_uraian text, p_penerima text) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := (p ->> 'transaksi_id')::uuid;
  v_nominal bigint;
begin
  if v_id is not null then
    select nominal into v_nominal from transaksi where id = v_id and proyek_id = p_proyek and jenis = 'keluar' and kategori = p_kategori;
    if not found then raise exception 'Transaksi yang dipilih tidak ditemukan' using errcode = '22023'; end if;
    if v_nominal <> p_total then raise exception 'Nominal transaksi yang dipilih berbeda dengan jumlah daftarnya' using errcode = '22023'; end if;
    if app.transaksi_terkait(v_id) is not null then raise exception 'Transaksi itu sudah punya daftar lain' using errcode = '22023'; end if;
    return v_id;
  end if;
  v_id := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  insert into transaksi (id, proyek_id, tanggal, uraian, jenis, kas, kategori, nominal, penerima, nomor_bukti)
  values (v_id, p_proyek, (p ->> 'tanggal')::date, p_uraian, 'keluar', p ->> 'kas', p_kategori, p_total, p_penerima, coalesce(btrim(p ->> 'nomor_bukti'), ''));
  return v_id;
end $$;

/* p: {proyek_id, dari, sampai, uraian, penerima, transaksi_id} atau {…, id, tanggal, kas, nomor_bukti} untuk transaksi baru. */
create function public.catat_upah(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_proyek uuid := (p ->> 'proyek_id')::uuid;
  v_dari date := (p ->> 'dari')::date;
  v_sampai date := (p ->> 'sampai')::date;
  v_total bigint;
  v_id uuid;
begin
  if auth.uid() is null or v_proyek not in (select app.proyek_admin()) then
    raise exception 'Hanya Admin proyek atau Team Leader yang bisa mencatat upah' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(app.kunci_buku(v_proyek));
  -- Kirim ulang permintaan yang sama tidak menggandakan pembayaran.
  select transaksi_id into v_id from bayar_upah where proyek_id = v_proyek and dari = v_dari and sampai = v_sampai and transaksi_id = (p ->> 'id')::uuid;
  if found then return v_id; end if;
  if exists (select 1 from bayar_upah where proyek_id = v_proyek and dari <= v_sampai and sampai >= v_dari) then
    raise exception 'Sebagian tanggal di periode ini sudah dibayar' using errcode = '22023';
  end if;
  select coalesce(sum(x.upah), 0) into v_total from (
    select round(sum(h.hari) * k.upah_harian)::bigint upah from hari_kerja h join pekerja k on k.id = h.pekerja_id
    where h.proyek_id = v_proyek and h.tanggal between v_dari and v_sampai group by k.id, k.upah_harian) x;
  if v_total <= 0 then raise exception 'Belum ada hari kerja di periode ini' using errcode = '22023'; end if;
  v_id := app.transaksi_daftar(p, v_proyek, 'upah', v_total, p ->> 'uraian', coalesce(p ->> 'penerima', ''));
  insert into bayar_upah (proyek_id, dari, sampai, transaksi_id) values (v_proyek, v_dari, v_sampai, v_id);
  return v_id;
end $$;
revoke all on function public.catat_upah(jsonb) from public, anon;
grant execute on function public.catat_upah(jsonb) to authenticated;

/* p: {transport_id, uraian, penerima, transaksi_id} atau {…, id, tanggal, kas, nomor_bukti}. */
create function public.catat_transport(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  t transport;
  v_id uuid;
  v_total bigint;
begin
  select * into t from transport where id = (p ->> 'transport_id')::uuid;
  if auth.uid() is null or not found or t.proyek_id not in (select app.proyek_admin()) then
    raise exception 'Daftar transport tidak ditemukan atau Anda tidak berhak' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(app.kunci_buku(t.proyek_id));
  select transaksi_id into v_id from transport where id = t.id;
  if v_id is not null then return v_id; end if;
  select count(*) * t.nominal_per_orang into v_total from transport_penerima where transport_id = t.id;
  if v_total <= 0 then raise exception 'Daftar transport ini belum punya penerima' using errcode = '22023'; end if;
  v_id := app.transaksi_daftar(p, t.proyek_id, 'transport', v_total, p ->> 'uraian', coalesce(p ->> 'penerima', ''));
  update transport set transaksi_id = v_id where id = t.id;
  return v_id;
end $$;
revoke all on function public.catat_transport(jsonb) from public, anon;
grant execute on function public.catat_transport(jsonb) to authenticated;
revoke all on function app.transaksi_daftar(jsonb, uuid, text, bigint, text, text) from public, anon, authenticated;

/* Daftar transport + penerimanya sekaligus; bila p.bayar diisi, langsung tercatat di buku kas. */
create function public.simpan_transport(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
begin
  insert into transport (id, proyek_id, tanggal, kegiatan, nominal_per_orang)
  values (v_id, (p ->> 'proyek_id')::uuid, (p ->> 'tanggal')::date, p ->> 'kegiatan', (p ->> 'nominal_per_orang')::bigint);
  insert into transport_penerima (transport_id, proyek_id, nama, jabatan)
  select v_id, (p ->> 'proyek_id')::uuid, e ->> 'nama', coalesce(e ->> 'jabatan', '') from jsonb_array_elements(coalesce(p -> 'penerima', '[]')) e;
  if jsonb_typeof(p -> 'bayar') = 'object' then perform catat_transport((p -> 'bayar') || jsonb_build_object('transport_id', v_id)); end if;
  return v_id;
end $$;
revoke all on function public.simpan_transport(jsonb) from public, anon;
grant execute on function public.simpan_transport(jsonb) to authenticated;

-- ---------- 6. simpan_transaksi menjaga NTPN ----------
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
  -- NTPN yang tidak dikirim (aplikasi versi lama) tetap seperti semula
  insert into transaksi_pajak (transaksi_id, proyek_id, jenis, nominal, disetor_pada, ntpn)
  select v_id, v_proyek, e ->> 'jenis', (e ->> 'nominal')::bigint, (e ->> 'disetor_pada')::date,
    coalesce(e ->> 'ntpn', (select x.ntpn from transaksi_pajak x where x.transaksi_id = v_id and x.jenis = e ->> 'jenis'), '')
  from jsonb_array_elements(coalesce(p -> 'pajak', '[]')) e
  on conflict (transaksi_id, jenis) do update set nominal = excluded.nominal, disetor_pada = excluded.disetor_pada, ntpn = excluded.ntpn;
  return v_id;
end $$;
revoke all on function public.simpan_transaksi(jsonb) from public, anon;
grant execute on function public.simpan_transaksi(jsonb) to authenticated;

-- ---------- 7. Berkas nota & bukti setor menempel pada transaksi ----------
alter table public.berkas_proyek add column transaksi_id uuid;
alter table public.berkas_proyek add foreign key (transaksi_id, proyek_id) references public.transaksi (id, proyek_id) on delete set null (transaksi_id);
create index berkas_proyek_transaksi_idx on public.berkas_proyek (transaksi_id, proyek_id);
drop policy berkas_proyek_tambah on public.berkas_proyek;
create policy berkas_proyek_tambah on public.berkas_proyek for insert to authenticated
  with check (proyek_id in (select app.proyek_terlihat()) and (transaksi_id is null or proyek_id in (select app.proyek_admin())));
