-- Nilai bantuan boleh dikosongkan (0) saat proyek dibuat; begitu RAB disahkan, nilai bantuan yang masih 0
-- diisi dari total RAB (dibulatkan, termasuk PPN bila aktif) yang dikirim aplikasi. Nilai yang sudah diisi tidak diubah.
drop function public.sahkan_rab(uuid);

create function public.sahkan_rab(p uuid, p_nilai bigint default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_kurang text;
begin
  if not (app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya perencana proyek atau Team Leader yang bisa mengesahkan RAB' using errcode = '42501';
  end if;
  perform 1 from proyek where id = p for update;
  if not app.rab_terbuka(p) then
    raise exception 'RAB sudah disahkan';
  end if;
  if not exists (select 1 from rab_pengaturan where proyek_id = p) then
    raise exception 'Pilih daerah dan tahun harga dulu';
  end if;
  if not exists (select 1 from rab_item where proyek_id = p) then
    raise exception 'RAB masih kosong';
  end if;
  select string_agg(distinct a.kode, ', ' order by a.kode) into v_kurang
  from rab_item r join ahsp a on a.id = r.ahsp_id
  where r.proyek_id = p and not exists (select 1 from ahsp_komponen k where k.ahsp_id = a.id);
  if v_kurang is not null then
    raise exception 'AHSP tanpa komponen: %', v_kurang;
  end if;
  select string_agg(distinct kode, ', ' order by kode) into v_kurang
  from v_rab_komponen where proyek_id = p and harga is null;
  if v_kurang is not null then
    raise exception 'Ada sumber daya tanpa harga dasar: %', v_kurang;
  end if;
  insert into rab_item_komponen (rab_item_id, sumber_daya_id, kode, nama, jenis, satuan, koefisien, harga)
  select rab_item_id, sumber_daya_id, kode, nama, jenis, satuan, koefisien, harga
  from v_rab_komponen where proyek_id = p;
  update proyek set status_rab = 'disahkan',
    nilai_bantuan = case when nilai_bantuan = 0 and coalesce(p_nilai, 0) > 0 then p_nilai else nilai_bantuan end
  where id = p;
end $$;
revoke all on function public.sahkan_rab(uuid, bigint) from public, anon;
grant execute on function public.sahkan_rab(uuid, bigint) to authenticated;
