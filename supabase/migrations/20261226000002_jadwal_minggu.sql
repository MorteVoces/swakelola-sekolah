-- Kurva S rencana ala Rumpaka: bobot per minggu (boleh tidak berurutan, porsi per minggu), pengesahan sendiri
-- setelah RAB sah, dan revisi jadwal oleh pengawas yang diputus Team Leader.

-- ---------- 1. Minggu & porsi per item ----------
create function app.jumlah_numeric(a numeric[]) returns numeric
language sql immutable set search_path = pg_catalog as $$ select coalesce(sum(x), 0) from unnest(a) x $$;

alter table public.jadwal_item
  add column minggu int[],
  add column porsi numeric[],
  add constraint jadwal_minggu_sah check (
    minggu is null or (cardinality(minggu) between 1 and 60 and 1 <= all (minggu) and 60 >= all (minggu))
  ),
  add constraint jadwal_porsi_sah check (
    porsi is null or (
      minggu is not null and cardinality(porsi) = cardinality(minggu) and 0 <= all (porsi)
      and abs(app.jumlah_numeric(porsi) - 100) <= 0.05
    )
  );

-- minggu_mulai/selesai selalu = min/max minggu (dipakai laporan lama); null minggu = berurutan mulai..selesai.
create function app.jadwal_rentang() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.minggu is not null then
    new.minggu_mulai := (select min(x) from unnest(new.minggu) x);
    new.minggu_selesai := (select max(x) from unnest(new.minggu) x);
  end if;
  return new;
end $$;
create trigger jadwal_rentang before insert or update on public.jadwal_item for each row execute function app.jadwal_rentang();

-- ---------- 2. Status kurva S ----------
alter table public.proyek add column status_jadwal text not null default 'draf' check (status_jadwal in ('draf', 'disahkan'));

create function app.jadwal_terbuka(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from proyek where id = p and status_jadwal = 'draf')
$$;
revoke all on function app.jadwal_terbuka(uuid) from public, anon;
grant execute on function app.jadwal_terbuka(uuid) to authenticated;

drop policy jadwal_item_tambah on public.jadwal_item;
drop policy jadwal_item_ubah on public.jadwal_item;
drop policy jadwal_item_hapus on public.jadwal_item;
create policy jadwal_item_tambah on public.jadwal_item for insert to authenticated
  with check (proyek_id in (select app.proyek_perencana()) and app.jadwal_terbuka(proyek_id));
create policy jadwal_item_ubah on public.jadwal_item for update to authenticated
  using (proyek_id in (select app.proyek_perencana()) and app.jadwal_terbuka(proyek_id))
  with check (proyek_id in (select app.proyek_perencana()) and app.jadwal_terbuka(proyek_id));
create policy jadwal_item_hapus on public.jadwal_item for delete to authenticated
  using (proyek_id in (select app.proyek_perencana()) and app.jadwal_terbuka(proyek_id));

-- ---------- 3. Revisi jadwal ----------
create table public.jadwal_revisi (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  nomor int not null,
  alasan text not null check (btrim(alasan) <> ''),
  isi jsonb not null check (jsonb_typeof(isi) = 'array'),
  sebelum jsonb,
  status text not null default 'usulan' check (status in ('usulan', 'disetujui', 'ditolak')),
  dibuat_oleh uuid references public.pengguna (id) on delete set null default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  diputus_oleh uuid references public.pengguna (id) on delete set null,
  diputus_pada timestamptz,
  unique (proyek_id, nomor)
);
create index jadwal_revisi_dibuat_idx on public.jadwal_revisi (dibuat_oleh);
create index jadwal_revisi_diputus_idx on public.jadwal_revisi (diputus_oleh);

-- Nomor urut per proyek dan pencatat diisi server; keputusan hanya lewat RPC di bawah.
create function app.jadwal_revisi_baru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from proyek where id = new.proyek_id for update;
  new.nomor := coalesce((select max(nomor) from jadwal_revisi where proyek_id = new.proyek_id), 0) + 1;
  new.dibuat_oleh := auth.uid();
  new.dibuat_pada := now();
  new.sebelum := null;
  new.diputus_oleh := null;
  new.diputus_pada := null;
  return new;
end $$;
create trigger jadwal_revisi_baru before insert on public.jadwal_revisi for each row execute function app.jadwal_revisi_baru();

alter table public.jadwal_revisi enable row level security;
revoke all on public.jadwal_revisi from public, anon, authenticated;
grant select, insert on public.jadwal_revisi to authenticated;
create policy jadwal_revisi_lihat on public.jadwal_revisi for select to authenticated
  using (proyek_id in (select app.proyek_terlihat()));
create policy jadwal_revisi_tambah on public.jadwal_revisi for insert to authenticated
  with check (proyek_id in (select app.proyek_unggah_foto()) and status = 'usulan' and not app.jadwal_terbuka(proyek_id));
create trigger riwayat after insert or update or delete on public.jadwal_revisi for each row execute function app.catat_riwayat('id');

-- ---------- 4. RPC ----------
create function public.sahkan_jadwal(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_kurang int;
begin
  if not (app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya perencana proyek atau Team Leader yang bisa mengesahkan kurva S' using errcode = '42501';
  end if;
  perform 1 from proyek where id = p for update;
  if not exists (select 1 from proyek where id = p and status_rab = 'disahkan') then
    raise exception 'Sahkan RAB dulu sebelum mengesahkan kurva S';
  end if;
  if not app.jadwal_terbuka(p) then
    raise exception 'Kurva S sudah disahkan';
  end if;
  select count(*) into v_kurang from rab_item r where r.proyek_id = p and not exists (select 1 from jadwal_item j where j.rab_item_id = r.id);
  if v_kurang > 0 then
    raise exception '% item RAB belum dijadwalkan', v_kurang;
  end if;
  update proyek set status_jadwal = 'disahkan' where id = p;
end $$;

create function public.buka_kunci_jadwal(p uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not app.tl_proyek(p) then
    raise exception 'Hanya Team Leader yang bisa membuka kunci kurva S' using errcode = '42501';
  end if;
  update proyek set status_jadwal = 'draf' where id = p;
end $$;

-- Jadwal sekarang dalam bentuk isi revisi: [{rab_item_id, minggu, porsi}]
create function app.jadwal_sekarang(p uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'rab_item_id', j.rab_item_id,
    'minggu', to_jsonb(coalesce(j.minggu, array(select generate_series(j.minggu_mulai, j.minggu_selesai)))),
    'porsi', to_jsonb(j.porsi)) order by j.minggu_mulai, j.rab_item_id), '[]'::jsonb)
  from jadwal_item j where j.proyek_id = p
$$;

create function public.setujui_revisi_jadwal(r uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_proyek uuid;
  v_status text;
  v_isi jsonb;
begin
  select proyek_id, status, isi into v_proyek, v_status, v_isi from jadwal_revisi where id = r for update;
  if v_proyek is null or not app.tl_proyek(v_proyek) then
    raise exception 'Hanya Team Leader yang bisa menyetujui revisi jadwal' using errcode = '42501';
  end if;
  if v_status <> 'usulan' then
    raise exception 'Revisi ini bukan usulan lagi (%)', v_status;
  end if;
  perform 1 from proyek where id = v_proyek for update;
  update jadwal_revisi set sebelum = app.jadwal_sekarang(v_proyek) where id = r;
  delete from jadwal_item where proyek_id = v_proyek;
  insert into jadwal_item (proyek_id, rab_item_id, minggu_mulai, minggu_selesai, minggu, porsi)
  select v_proyek, x.rab_item_id, 1, 1, x.minggu, x.porsi
  from jsonb_to_recordset(v_isi) as x(rab_item_id uuid, minggu int[], porsi numeric[]);
  update jadwal_revisi set status = 'disetujui', diputus_oleh = auth.uid(), diputus_pada = now() where id = r;
end $$;

create function public.tolak_revisi_jadwal(r uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_proyek uuid;
  v_status text;
begin
  select proyek_id, status into v_proyek, v_status from jadwal_revisi where id = r for update;
  if v_proyek is null or not app.tl_proyek(v_proyek) then
    raise exception 'Hanya Team Leader yang bisa menolak revisi jadwal' using errcode = '42501';
  end if;
  if v_status <> 'usulan' then
    raise exception 'Revisi ini bukan usulan lagi (%)', v_status;
  end if;
  update jadwal_revisi set status = 'ditolak', diputus_oleh = auth.uid(), diputus_pada = now() where id = r;
end $$;

revoke all on function public.sahkan_jadwal(uuid), public.buka_kunci_jadwal(uuid), public.setujui_revisi_jadwal(uuid),
  public.tolak_revisi_jadwal(uuid), app.jadwal_sekarang(uuid) from public, anon;
grant execute on function public.sahkan_jadwal(uuid), public.buka_kunci_jadwal(uuid), public.setujui_revisi_jadwal(uuid),
  public.tolak_revisi_jadwal(uuid) to authenticated;
