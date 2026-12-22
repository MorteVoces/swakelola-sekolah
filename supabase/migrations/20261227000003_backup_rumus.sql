-- Backup volume rencana memakai kolom "Perhitungan" seperti di Excel (mis. 6,97 × 8,12 + 0,232 × 3,335).
-- Teks rumus disimpan apa adanya; hasilnya (dihitung aplikasi) masuk qty sehingga volume item = hasil rumus.
alter table public.backup_segmen add column rumus text check (length(rumus) <= 500);

create or replace function public.simpan_backup(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_proyek uuid := (p->>'proyek_id')::uuid;
  v_item uuid := (p->>'rab_item_id')::uuid;
  v_jenis text := p->>'jenis';
  v_volume numeric;
  v_n int;
begin
  if v_jenis not in ('rencana', 'realisasi') then raise exception 'Jenis backup tidak dikenal' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p->'segmen', '[]')) <> 'array' then raise exception 'Segmen harus berupa daftar' using errcode = '22023'; end if;
  if jsonb_array_length(coalesce(p->'segmen', '[]')) > 500 then raise exception 'Segmen terlalu banyak (maksimal 500 per item)' using errcode = '22023'; end if;
  if not exists (select 1 from rab_item where id = v_item and proyek_id = v_proyek) then raise exception 'Item RAB tidak ditemukan' using errcode = '23503'; end if;
  if not ((v_jenis = 'realisasi' and v_proyek in (select app.proyek_unggah_foto())) or (v_jenis = 'rencana' and v_proyek in (select app.proyek_perencana()))) then
    raise exception 'Tidak berhak mengubah backup data ini' using errcode = '42501';
  end if;
  if v_jenis = 'rencana' and exists (select 1 from proyek where id = v_proyek and status_rab <> 'draf') then
    raise exception 'RAB sudah disahkan; buka kembali dulu untuk mengubah backup volume' using errcode = '55000';
  end if;
  perform pg_advisory_xact_lock(hashtext('backup_segmen'), hashtext(v_item::text || v_jenis));
  delete from backup_segmen where rab_item_id = v_item and proyek_id = v_proyek and jenis = v_jenis;
  insert into backup_segmen (proyek_id, rab_item_id, jenis, urutan, label, qty, p, l, t, koef, rumus)
  select v_proyek, v_item, v_jenis, s.n::int, coalesce(s.x->>'label', ''),
    nullif(s.x->>'qty', '')::numeric, nullif(s.x->>'p', '')::numeric, nullif(s.x->>'l', '')::numeric,
    nullif(s.x->>'t', '')::numeric, nullif(s.x->>'koef', '')::numeric, nullif(s.x->>'rumus', '')
  from jsonb_array_elements(coalesce(p->'segmen', '[]')) with ordinality as s(x, n);
  if v_jenis = 'rencana' and jsonb_array_length(coalesce(p->'segmen', '[]')) > 0 then
    select round(coalesce(sum(case when qty is null and b.p is null and l is null and t is null then 0
      else coalesce(qty, 1) * coalesce(b.p, 1) * coalesce(l, 1) * coalesce(t, 1) * coalesce(koef, 1) end), 0), 4)
    into v_volume from backup_segmen b where rab_item_id = v_item and jenis = 'rencana';
    update rab_item set volume = v_volume where id = v_item and proyek_id = v_proyek;
    get diagnostics v_n = row_count;
    if v_n = 0 then raise exception 'Volume RAB tidak bisa diubah' using errcode = '42501'; end if;
  end if;
end $$;
