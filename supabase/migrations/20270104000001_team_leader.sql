-- Putaran Team Leader: (1) buku uang Team Leader per proyek, terpisah dari buku resmi sekolah, (2) CCO dan revisi jadwal
-- bisa dikembalikan dengan catatan, (3) mengatur tim lintas sekolah, (4) proyek arsip hanya bisa dibaca.
-- Hanya menambah: tidak ada baris lama yang diubah atau dihapus.

-- ---------- 1. Buku uang Team Leader ----------
-- Rencana uang (cashflow): dianggap sudah terjadi begitu ada catatan uang_tl yang menunjuknya.
create table public.uang_tl_rencana (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  tanggal date not null,
  jenis text not null check (jenis in ('masuk', 'keluar')),
  nominal bigint not null check (nominal > 0),
  uraian text not null check (btrim(uraian) <> '' and length(uraian) <= 300),
  pihak text not null default '' check (length(pihak) <= 120),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  unique (id, proyek_id)
);
create index uang_tl_rencana_proyek_idx on public.uang_tl_rencana (proyek_id, tanggal);
create index uang_tl_rencana_dibuat_oleh_idx on public.uang_tl_rencana (dibuat_oleh);
comment on table public.uang_tl_rencana is 'Rencana uang masuk dan keluar Team Leader per proyek. Hanya Team Leader yang bisa membaca.';

create table public.uang_tl (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  tanggal date not null,
  jenis text not null check (jenis in ('masuk', 'keluar')),
  nominal bigint not null check (nominal > 0),
  uraian text not null check (btrim(uraian) <> '' and length(uraian) <= 300),
  -- masuk: diterima dari siapa; keluar: diberikan kepada siapa
  pihak text not null default '' check (length(pihak) <= 120),
  bukti_path text,
  bukti_nama text not null default '',
  -- Rencana yang terjadi lewat catatan ini; satu rencana paling banyak satu catatan
  rencana_id uuid unique,
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  foreign key (rencana_id, proyek_id) references public.uang_tl_rencana (id, proyek_id) on delete set null (rencana_id)
);
create index uang_tl_rencana_id_idx on public.uang_tl (rencana_id, proyek_id);
create index uang_tl_proyek_idx on public.uang_tl (proyek_id, tanggal);
create index uang_tl_dibuat_oleh_idx on public.uang_tl (dibuat_oleh);
comment on table public.uang_tl is 'Uang masuk dan keluar Team Leader per proyek. Hanya Team Leader yang bisa membaca; tidak pernah masuk buku resmi sekolah.';

do $$
declare t text;
begin
  foreach t in array array['uang_tl', 'uang_tl_rencana'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (proyek_id in (select app.proyek_tl()))', t || '_lihat', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (proyek_id in (select app.proyek_tl()))', t || '_tambah', t);
    execute format('create policy %I on public.%I for update to authenticated using (proyek_id in (select app.proyek_tl())) with check (proyek_id in (select app.proyek_tl()))', t || '_ubah', t);
    execute format('create policy %I on public.%I for delete to authenticated using (proyek_id in (select app.proyek_tl()))', t || '_hapus', t);
    execute format('create trigger jaga_pencatat before insert or update on public.%I for each row execute function app.jaga_pencatat()', t);
    execute format('create trigger riwayat after insert or update or delete on public.%I for each row execute function app.catat_riwayat(%L)', t, 'id');
  end loop;
end $$;

-- Riwayatnya juga hanya untuk Team Leader; tabel lain tetap seperti semula.
drop policy riwayat_lihat on public.riwayat;
create policy riwayat_lihat on public.riwayat for select to authenticated
  using (
    case when tabel in ('uang_tl', 'uang_tl_rencana') then (select app.is_team_leader()) and kantor_id = (select app.kantor_saya())
      when tabel in ('pelaksana', 'pengeluaran_aktual')
      then proyek_id in (select app.proyek_admin())
        or (proyek_id is null and (select app.is_team_leader()) and kantor_id = (select app.kantor_saya()))
      else proyek_id in (select app.proyek_terlihat())
        or ((select app.is_team_leader()) and kantor_id = (select app.kantor_saya()))
        or (proyek_id is null and kantor_id = (select app.kantor_saya()))
    end
  );

-- Foto bukti: bucket sendiri, karena berkas di bucket 'dokumen' terbaca semua anggota proyek. Alamat: <proyek_id>/<acak>/<nama>.
insert into storage.buckets (id, name, public) values ('uang-tl', 'uang-tl', false) on conflict (id) do nothing;
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'storage' and table_name = 'buckets' and column_name = 'file_size_limit') then
    execute $q$update storage.buckets set file_size_limit = 20971520 where id = 'uang-tl'$q$;
  end if;
end $$;
create policy uang_tl_obj_lihat on storage.objects for select to authenticated
  using (bucket_id = 'uang-tl' and app.proyek_dari_path(name) in (select app.proyek_tl()));
create policy uang_tl_obj_tambah on storage.objects for insert to authenticated
  with check (bucket_id = 'uang-tl' and app.proyek_dari_path(name) in (select app.proyek_tl()));
create policy uang_tl_obj_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'uang-tl' and app.proyek_dari_path(name) in (select app.proyek_tl()));

-- ---------- 2. Keputusan dengan catatan ----------
alter table public.cco add column catatan text not null default '';
comment on column public.cco.catatan is 'Catatan Team Leader saat mengembalikan CCO; kosong lagi setelah diajukan ulang.';
alter table public.jadwal_revisi add column catatan text not null default '';
comment on column public.jadwal_revisi.catatan is 'Alasan Team Leader menolak revisi.';

create function public.kembalikan_cco(p uuid, p_catatan text) returns void
language plpgsql security definer set search_path = public as $$
declare v_proyek uuid;
begin
  select proyek_id into v_proyek from cco where id = p for update;
  if v_proyek is null or not app.tl_proyek(v_proyek) then
    raise exception 'Hanya Team Leader yang bisa mengembalikan CCO' using errcode = '42501';
  end if;
  if btrim(coalesce(p_catatan, '')) = '' then
    raise exception 'Isi catatan supaya pengawas tahu apa yang perlu diperbaiki' using errcode = '22023';
  end if;
  update cco set status = 'draf', catatan = btrim(p_catatan) where id = p and status = 'usulan';
  if not found then raise exception 'CCO ini tidak sedang menunggu keputusan' using errcode = '55000'; end if;
end $$;

create function app.cco_diajukan_ulang() returns trigger
language plpgsql set search_path = public as $$
begin
  new.catatan := '';
  return new;
end $$;
create trigger cco_diajukan_ulang before update of status on public.cco
  for each row when (old.status = 'draf' and new.status = 'usulan') execute function app.cco_diajukan_ulang();

-- Versi dengan alasan; versi lama (tanpa alasan) dibiarkan untuk aplikasi yang belum dimuat ulang.
create function public.tolak_revisi_jadwal(r uuid, p_catatan text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if btrim(coalesce(p_catatan, '')) = '' then
    raise exception 'Isi alasan supaya pengawas tahu apa yang perlu diperbaiki' using errcode = '22023';
  end if;
  perform tolak_revisi_jadwal(r);
  update jadwal_revisi set catatan = btrim(p_catatan) where id = r;
end $$;
revoke all on function public.kembalikan_cco(uuid, text), public.tolak_revisi_jadwal(uuid, text) from public, anon;
grant execute on function public.kembalikan_cco(uuid, text), public.tolak_revisi_jadwal(uuid, text) to authenticated;

-- ---------- 3. Tim lintas sekolah ----------
/* Semua tugas p_dari (di proyek yang tidak diarsipkan) pindah ke p_ke dengan jabatan yang sama. Mengembalikan jumlah tugas yang pindah. */
create function public.ganti_petugas(p_dari uuid, p_ke uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_kantor uuid := app.kantor_saya();
  v_n integer;
begin
  if not coalesce(app.is_team_leader(), false) then
    raise exception 'Hanya Team Leader yang bisa mengganti petugas' using errcode = '42501';
  end if;
  if p_dari = p_ke or not exists (select 1 from pengguna where id = p_dari and kantor_id = v_kantor)
     or not exists (select 1 from pengguna where id = p_ke and kantor_id = v_kantor and aktif) then
    raise exception 'Pilih dua anggota yang berbeda; penggantinya harus aktif' using errcode = '22023';
  end if;
  insert into penugasan (proyek_id, pengguna_id, jabatan, dibuat_oleh)
  select t.proyek_id, p_ke, t.jabatan, auth.uid() from penugasan t join proyek pr on pr.id = t.proyek_id
  where t.pengguna_id = p_dari and pr.kantor_id = v_kantor and pr.diarsipkan_pada is null
  on conflict do nothing;
  delete from penugasan t using proyek pr
  where pr.id = t.proyek_id and t.pengguna_id = p_dari and pr.kantor_id = v_kantor and pr.diarsipkan_pada is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create index riwayat_oleh_idx on public.riwayat (oleh, pada desc);
/* Kapan tiap anggota kantor terakhir mengisi atau mengubah data. */
create function public.aktivitas_anggota() returns table (pengguna_id uuid, terakhir timestamptz)
language sql stable security definer set search_path = public as $$
  select u.id, (select r.pada from riwayat r where r.oleh = u.id order by r.pada desc limit 1)
  from pengguna u where app.is_team_leader() and u.kantor_id = app.kantor_saya()
$$;
revoke all on function public.ganti_petugas(uuid, uuid), public.aktivitas_anggota() from public, anon;
grant execute on function public.ganti_petugas(uuid, uuid), public.aktivitas_anggota() to authenticated;

-- Kantor selalu punya paling sedikit satu Team Leader aktif. Akun demo dikecualikan karena berganti-ganti peran.
create function app.jaga_team_leader() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or old.demo then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('team_leader:' || old.kantor_id::text, 0));
  if not exists (select 1 from pengguna where kantor_id = old.kantor_id and id <> old.id and team_leader and aktif) then
    raise exception 'Kantor harus punya paling sedikit satu Team Leader aktif' using errcode = '55000';
  end if;
  return new;
end $$;
create trigger jaga_team_leader before update of team_leader, aktif on public.pengguna
  for each row when (old.team_leader and old.aktif and not (new.team_leader and new.aktif)) execute function app.jaga_team_leader();

-- ---------- 4. Proyek arsip hanya bisa dibaca ----------
create function app.jaga_arsip() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_proyek uuid := case when tg_op = 'DELETE' then old.proyek_id else new.proyek_id end;
begin
  if auth.uid() is not null and exists (select 1 from proyek where id = v_proyek and diarsipkan_pada is not null) then
    raise exception 'Proyek ini sudah diarsipkan. Minta Team Leader mengembalikannya dulu untuk mengubah isinya.' using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables b on b.table_schema = c.table_schema and b.table_name = c.table_name and b.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'proyek_id' and c.table_name not in ('riwayat', 'uang_tl', 'uang_tl_rencana', 'penugasan', 'pustaka')
  loop
    execute format('create trigger a_jaga_arsip before insert or update or delete on public.%I for each row execute function app.jaga_arsip()', t);
  end loop;
end $$;
create function app.jaga_arsip_proyek() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and to_jsonb(new) - 'nilai_bantuan' - 'diarsipkan_pada' is distinct from to_jsonb(old) - 'nilai_bantuan' - 'diarsipkan_pada' then
    raise exception 'Proyek ini sudah diarsipkan. Kembalikan dulu untuk mengubah isinya.' using errcode = '55000';
  end if;
  return new;
end $$;
create trigger a_jaga_arsip before update on public.proyek
  for each row when (old.diarsipkan_pada is not null and new.diarsipkan_pada is not null) execute function app.jaga_arsip_proyek();
revoke all on function app.cco_diajukan_ulang(), app.jaga_team_leader(), app.jaga_arsip(), app.jaga_arsip_proyek() from public, anon, authenticated;
