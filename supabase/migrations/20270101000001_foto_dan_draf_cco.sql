-- Satu foto dipakai di beberapa laporan, foto pada CCO, dan draf CCO.
-- Hanya menambah: tanggal_laporan dan rab_item_id di tabel foto tetap pemakaian utama, data lama tidak berubah.

-- ---------- 1. Pemakaian tambahan sebuah foto ----------
create table public.foto_pakai (
  id uuid primary key default gen_random_uuid(),
  foto_id uuid not null,
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  tanggal date,
  rab_item_id uuid,
  cco_id uuid,
  dibuat_pada timestamptz not null default now(),
  constraint foto_pakai_satu_tujuan check (num_nonnulls(tanggal, rab_item_id, cco_id) = 1),
  constraint foto_pakai_unik unique nulls not distinct (foto_id, tanggal, rab_item_id, cco_id),
  constraint foto_pakai_foto_fk foreign key (foto_id, proyek_id) references public.foto (id, proyek_id) on delete cascade,
  constraint foto_pakai_item_fk foreign key (rab_item_id, proyek_id) references public.rab_item (id, proyek_id) on delete cascade,
  constraint foto_pakai_cco_fk foreign key (cco_id, proyek_id) references public.cco (id, proyek_id) on delete cascade
);
create index foto_pakai_foto_idx on public.foto_pakai (foto_id, proyek_id);
create index foto_pakai_proyek_idx on public.foto_pakai (proyek_id);
create index foto_pakai_item_idx on public.foto_pakai (rab_item_id, proyek_id);
create index foto_pakai_cco_idx on public.foto_pakai (cco_id, proyek_id);
comment on table public.foto_pakai is 'Pemakaian tambahan foto: laporan harian tanggal lain, backup volume item lain, atau CCO. Satu baris satu tujuan.';

alter table public.foto_pakai enable row level security;
revoke all on public.foto_pakai from anon, authenticated;
grant select, insert, delete on public.foto_pakai to authenticated;
create policy foto_pakai_lihat on public.foto_pakai for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy foto_pakai_tambah on public.foto_pakai for insert to authenticated with check (proyek_id in (select app.proyek_unggah_foto()));
create policy foto_pakai_hapus on public.foto_pakai for delete to authenticated using (proyek_id in (select app.proyek_unggah_foto()));
create trigger riwayat after insert or update or delete on public.foto_pakai for each row execute function app.catat_riwayat('id');

-- Foto CCO yang sudah disetujui ikut terkunci (aturan sama dengan item CCO).
create function app.jaga_foto_cco() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null
     and exists (select 1 from cco where id = coalesce(new.cco_id, old.cco_id) and status = 'disetujui')
     and not (tg_op = 'DELETE' and (app.tl_proyek(old.proyek_id) or not exists (select 1 from proyek where id = old.proyek_id))) then
    raise exception 'Foto dipakai di CCO yang sudah disetujui dan terkunci' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
create trigger jaga_foto_cco before insert or delete on public.foto_pakai for each row execute function app.jaga_foto_cco();

-- ---------- 2. Draf CCO ----------
alter table public.cco drop constraint cco_status_check;
alter table public.cco add constraint cco_status_check check (status in ('draf', 'usulan', 'disetujui'));

create or replace function app.jaga_cco() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.status = 'disetujui' and not app.tl_proyek(new.proyek_id) then
    raise exception 'Hanya Team Leader yang bisa menyetujui CCO' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' then
    if old.status = 'disetujui' and auth.uid() is not null then
      raise exception 'CCO sudah disetujui dan terkunci' using errcode = '42501';
    end if;
    if new.status = 'disetujui' and not app.tl_proyek(new.proyek_id) then
      raise exception 'Hanya Team Leader yang bisa menyetujui CCO' using errcode = '42501';
    end if;
    if new.status = 'disetujui' and old.status = 'draf' then
      raise exception 'CCO masih draf. Ajukan dulu sebelum disetujui' using errcode = '42501';
    end if;
  end if;
  -- TL tetap boleh menghapus (mis. menghapus proyek beserta isinya)
  if tg_op = 'DELETE' and old.status = 'disetujui' and auth.uid() is not null and not app.tl_proyek(old.proyek_id)
     and exists (select 1 from proyek where id = old.proyek_id) then -- proyek tidak ada lagi = hapus berantai
    raise exception 'CCO sudah disetujui dan terkunci' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

-- simpan_cco: + status ('draf' atau 'usulan'; kosong = usulan) dan foto (daftar id; tidak dikirim = foto tidak diubah).
create or replace function public.simpan_cco(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  v_proyek uuid := (p ->> 'proyek_id')::uuid;
  v_status text := coalesce(p ->> 'status', 'usulan');
begin
  if v_status not in ('draf', 'usulan') then
    raise exception 'CCO hanya bisa disimpan sebagai draf atau usulan' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p -> 'item', '[]')) e
    where e ->> 'menu_id' is not null and not exists (select 1 from rab_menu m where m.id = (e ->> 'menu_id')::uuid and m.proyek_id = v_proyek)) then
    raise exception 'Bangunan tidak ada di proyek ini' using errcode = '23503';
  end if;
  insert into cco (id, proyek_id, nomor, tanggal, alasan, status)
  values (v_id, v_proyek, coalesce(p ->> 'nomor', ''), (p ->> 'tanggal')::date, coalesce(p ->> 'alasan', ''), v_status)
  on conflict (id) do update set nomor = excluded.nomor, tanggal = excluded.tanggal, alasan = excluded.alasan, status = excluded.status;
  delete from cco_item where cco_id = v_id;
  insert into cco_item (cco_id, proyek_id, rab_item_id, menu_id, uraian, satuan, volume_semula, volume_menjadi, harga_satuan)
  select v_id, v_proyek, (e ->> 'rab_item_id')::uuid, (e ->> 'menu_id')::uuid, e ->> 'uraian', e ->> 'satuan', (e ->> 'volume_semula')::numeric,
    (e ->> 'volume_menjadi')::numeric, (e ->> 'harga_satuan')::bigint
  from jsonb_array_elements(coalesce(p -> 'item', '[]')) e;
  if jsonb_typeof(p -> 'foto') = 'array' then
    delete from foto_pakai where cco_id = v_id and not (p -> 'foto') ? foto_id::text;
    insert into foto_pakai (foto_id, proyek_id, cco_id)
    select distinct x::uuid, v_proyek, v_id from jsonb_array_elements_text(p -> 'foto') x
    on conflict do nothing;
  end if;
  return v_id;
end $$;
