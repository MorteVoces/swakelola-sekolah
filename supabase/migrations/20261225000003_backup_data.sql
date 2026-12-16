-- Backup data volume per item RAB (segmen Jml × P × L × T × Koef, ala RumpakaSupervisor).
--   rencana   = perhitungan volume RAB oleh Perencana (disiapkan; volume item RAB belum otomatis mengikuti segmen)
--   realisasi = ukuran lapangan oleh Pengawas, dasar volume CCO
create table public.backup_segmen (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null,
  rab_item_id uuid not null,
  jenis text not null check (jenis in ('rencana', 'realisasi')),
  urutan int not null default 0,
  label text not null default '' check (length(label) <= 80),
  qty numeric(14, 4),
  p numeric(14, 4),
  l numeric(14, 4),
  t numeric(14, 4),
  koef numeric(14, 6),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  foreign key (rab_item_id, proyek_id) references public.rab_item (id, proyek_id) on delete cascade
);
create index backup_segmen_item_idx on public.backup_segmen (rab_item_id, proyek_id, jenis, urutan);
create index backup_segmen_proyek_idx on public.backup_segmen (proyek_id);
create index backup_segmen_dibuat_oleh_idx on public.backup_segmen (dibuat_oleh);

alter table public.backup_segmen enable row level security;
grant select, insert, update, delete on public.backup_segmen to authenticated;
create policy backup_segmen_lihat on public.backup_segmen for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy backup_segmen_tambah on public.backup_segmen for insert to authenticated with check (
  (jenis = 'realisasi' and proyek_id in (select app.proyek_unggah_foto())) or (jenis = 'rencana' and proyek_id in (select app.proyek_perencana())));
create policy backup_segmen_ubah on public.backup_segmen for update to authenticated
  using ((jenis = 'realisasi' and proyek_id in (select app.proyek_unggah_foto())) or (jenis = 'rencana' and proyek_id in (select app.proyek_perencana())))
  with check ((jenis = 'realisasi' and proyek_id in (select app.proyek_unggah_foto())) or (jenis = 'rencana' and proyek_id in (select app.proyek_perencana())));
create policy backup_segmen_hapus on public.backup_segmen for delete to authenticated using (
  (jenis = 'realisasi' and proyek_id in (select app.proyek_unggah_foto())) or (jenis = 'rencana' and proyek_id in (select app.proyek_perencana())));
create trigger jaga_pencatat before insert or update on public.backup_segmen for each row execute function app.jaga_pencatat();
create trigger riwayat after insert or update or delete on public.backup_segmen for each row execute function app.catat_riwayat('id');

-- Ganti seluruh segmen satu item (satu jenis) sekaligus. RLS tetap berlaku (security invoker):
-- bila pengguna tidak berhak, sisipan ditolak dan seluruh perubahan dibatalkan.
create function public.simpan_backup(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_proyek uuid := (p->>'proyek_id')::uuid;
  v_item uuid := (p->>'rab_item_id')::uuid;
  v_jenis text := p->>'jenis';
begin
  if v_jenis not in ('rencana', 'realisasi') then raise exception 'Jenis backup tidak dikenal' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p->'segmen', '[]')) <> 'array' then raise exception 'Segmen harus berupa daftar' using errcode = '22023'; end if;
  if jsonb_array_length(coalesce(p->'segmen', '[]')) > 500 then raise exception 'Segmen terlalu banyak (maksimal 500 per item)' using errcode = '22023'; end if;
  if not exists (select 1 from rab_item where id = v_item and proyek_id = v_proyek) then raise exception 'Item RAB tidak ditemukan' using errcode = '23503'; end if;
  if not ((v_jenis = 'realisasi' and v_proyek in (select app.proyek_unggah_foto())) or (v_jenis = 'rencana' and v_proyek in (select app.proyek_perencana()))) then
    raise exception 'Tidak berhak mengubah backup data ini' using errcode = '42501';
  end if;
  -- Dua simpan bersamaan untuk item & jenis yang sama diantrekan supaya segmen tidak dobel.
  perform pg_advisory_xact_lock(hashtext('backup_segmen'), hashtext(v_item::text || v_jenis));
  delete from backup_segmen where rab_item_id = v_item and proyek_id = v_proyek and jenis = v_jenis;
  insert into backup_segmen (proyek_id, rab_item_id, jenis, urutan, label, qty, p, l, t, koef)
  select v_proyek, v_item, v_jenis, s.n::int, coalesce(s.x->>'label', ''),
    nullif(s.x->>'qty', '')::numeric, nullif(s.x->>'p', '')::numeric, nullif(s.x->>'l', '')::numeric,
    nullif(s.x->>'t', '')::numeric, nullif(s.x->>'koef', '')::numeric
  from jsonb_array_elements(coalesce(p->'segmen', '[]')) with ordinality as s(x, n);
end $$;
revoke all on function public.simpan_backup(jsonb) from public, anon;
grant execute on function public.simpan_backup(jsonb) to authenticated;
