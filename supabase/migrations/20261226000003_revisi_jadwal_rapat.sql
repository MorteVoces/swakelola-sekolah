-- Menutup celah revisi jadwal (temuan review 18 Des 2026):
-- 1. Revisi hanya bisa disetujui saat kurva S berstatus disahkan (tidak menimpa draf perencana setelah buka kunci).
-- 2. Isi revisi wajib berisi minggu 1–60 yang sah untuk tiap item.
-- 3. Pengawas bisa menarik usulannya sendiri (status 'ditarik').
-- 4. Item RAB yang ada di kurva S yang sudah sah tidak bisa dihapus (kalau tidak, jadwalnya ikut terhapus diam-diam).

-- ---------- 2. Isi revisi sah ----------
create function app.isi_jadwal_sah(isi jsonb) returns boolean
language sql immutable set search_path = pg_catalog as $$
  select jsonb_typeof(isi) = 'array' and not exists (
    select 1 from jsonb_array_elements(isi) e
    where jsonb_typeof(e -> 'rab_item_id') is distinct from 'string'
       or jsonb_typeof(e -> 'minggu') is distinct from 'array'
       or jsonb_array_length(e -> 'minggu') not between 1 and 60
       or exists (
         select 1 from jsonb_array_elements(e -> 'minggu') m
         where jsonb_typeof(m) <> 'number' or (m #>> '{}')::numeric not between 1 and 60 or (m #>> '{}')::numeric <> floor((m #>> '{}')::numeric)
       )
  )
$$;
alter table public.jadwal_revisi add constraint jadwal_revisi_isi_sah check (app.isi_jadwal_sah(isi));

-- ---------- 3. Status ditarik ----------
alter table public.jadwal_revisi drop constraint jadwal_revisi_status_check;
alter table public.jadwal_revisi add constraint jadwal_revisi_status_check check (status in ('usulan', 'disetujui', 'ditolak', 'ditarik'));

create function public.tarik_revisi_jadwal(r uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_oleh uuid;
  v_status text;
begin
  select dibuat_oleh, status into v_oleh, v_status from jadwal_revisi where id = r for update;
  if v_oleh is null or v_oleh <> auth.uid() then
    raise exception 'Hanya pengaju yang bisa menarik revisi jadwal ini' using errcode = '42501';
  end if;
  if v_status <> 'usulan' then
    raise exception 'Revisi ini bukan usulan lagi (%)', v_status;
  end if;
  update jadwal_revisi set status = 'ditarik', diputus_oleh = auth.uid(), diputus_pada = now() where id = r;
end $$;
revoke all on function public.tarik_revisi_jadwal(uuid) from public, anon;
grant execute on function public.tarik_revisi_jadwal(uuid) to authenticated;

-- ---------- 1. Setujui hanya saat disahkan (+ tandai penulisan jadwal oleh RPC) ----------
create or replace function public.setujui_revisi_jadwal(r uuid) returns void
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
  if app.jadwal_terbuka(v_proyek) then
    raise exception 'Kurva S sedang dibuka untuk disusun ulang; revisi tidak bisa disetujui. Sahkan kurva S dulu atau tolak revisi ini.';
  end if;
  perform set_config('app.jadwal_oleh_rpc', 'ya', true);
  update jadwal_revisi set sebelum = app.jadwal_sekarang(v_proyek) where id = r;
  delete from jadwal_item where proyek_id = v_proyek;
  insert into jadwal_item (proyek_id, rab_item_id, minggu_mulai, minggu_selesai, minggu, porsi)
  select v_proyek, x.rab_item_id, 1, 1, x.minggu, x.porsi
  from jsonb_to_recordset(v_isi) as x(rab_item_id uuid, minggu int[], porsi numeric[]);
  perform set_config('app.jadwal_oleh_rpc', '', true);
  update jadwal_revisi set status = 'disetujui', diputus_oleh = auth.uid(), diputus_pada = now() where id = r;
end $$;

-- ---------- 4. Jadwal di kurva S sah tidak ikut terhapus ----------
-- Dipasang di jadwal_item: menangkap hapus langsung maupun hapus berantai dari rab_item/rab_menu.
-- Proyek yang dihapus (baris proyek sudah tidak terlihat) dan penulisan oleh RPC revisi tetap boleh.
create function app.jaga_jadwal_sah() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('app.jadwal_oleh_rpc', true), '') = 'ya' then return old; end if;
  if exists (select 1 from proyek where id = old.proyek_id and status_jadwal = 'disahkan') then
    raise exception 'Item ini ada di kurva S yang sudah disahkan. Ajukan revisi jadwal atau minta Team Leader membuka kunci kurva S dulu.'
      using errcode = '23503';
  end if;
  return old;
end $$;
create trigger jaga_jadwal_sah before delete on public.jadwal_item for each row execute function app.jaga_jadwal_sah();
