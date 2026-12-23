-- Masukan Rama: perencana boleh membuat proyek (otomatis jadi perencana proyek itu) dan mengubah identitas proyeknya.
-- Nilai kontrak (kolom nilai_bantuan) tidak lagi diketik: mengikuti total RAB selama RAB terbuka (sinkron_nilai_kontrak)
-- dan dikunci bersama RAB. RAB dikunci oleh pengawas setelah dicek (atau TL); tombol sahkan perencana dihapus di aplikasi.

-- Pembuat proyek: Team Leader, atau pengguna yang sudah menjadi perencana di salah satu proyek kantornya.
create function app.boleh_buat_proyek() returns boolean
language sql stable security definer set search_path = public as $$
  select app.is_team_leader() or exists (
    select 1 from public.penugasan t join public.proyek pr on pr.id = t.proyek_id join public.pengguna u on u.id = t.pengguna_id
    where t.pengguna_id = auth.uid() and t.jabatan = 'perencana' and u.aktif and pr.kantor_id = app.kantor_saya()
  )
$$;

create or replace function public.simpan_proyek(p_id uuid, p_data jsonb, p_pejabat jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := p_id;
  v_kosong text := nullif(trim(coalesce(p_data ->> 'nama_sekolah', '')), '');
begin
  if v_id is null then
    if not app.boleh_buat_proyek() then
      raise exception 'Hanya perencana atau Team Leader yang bisa membuat proyek' using errcode = '42501';
    end if;
    insert into proyek (
      kantor_id, nama_sekolah, npsn, jenjang, alamat, desa, kecamatan, kabupaten, provinsi, tahun_anggaran,
      nilai_bantuan, nomor_sk, nomor_pks, tanggal_pks, tanggal_mulai, durasi_hari
    ) values (
      app.kantor_saya(), v_kosong, p_data ->> 'npsn', p_data ->> 'jenjang',
      nullif(p_data ->> 'alamat', ''), nullif(p_data ->> 'desa', ''), nullif(p_data ->> 'kecamatan', ''),
      nullif(p_data ->> 'kabupaten', ''), nullif(p_data ->> 'provinsi', ''), (p_data ->> 'tahun_anggaran')::int,
      coalesce((p_data ->> 'nilai_bantuan')::bigint, 0), nullif(p_data ->> 'nomor_sk', ''), nullif(p_data ->> 'nomor_pks', ''),
      nullif(p_data ->> 'tanggal_pks', '')::date, nullif(p_data ->> 'tanggal_mulai', '')::date,
      nullif(p_data ->> 'durasi_hari', '')::int
    )
    returning id into v_id;
    if not app.is_team_leader() then
      insert into penugasan (proyek_id, pengguna_id, jabatan, dibuat_oleh) values (v_id, auth.uid(), 'perencana', auth.uid());
    end if;
  else
    if not (app.tl_proyek(v_id) or app.punya_jabatan(v_id, 'perencana')) then
      raise exception 'Proyek tidak ditemukan atau Anda tidak berhak mengubahnya' using errcode = '42501';
    end if;
    -- kantor_id dan status tidak pernah diambil dari p_data; nilai kontrak hanya TL yang boleh menimpa lewat form
    update proyek set
      nama_sekolah = v_kosong,
      npsn = p_data ->> 'npsn',
      jenjang = p_data ->> 'jenjang',
      alamat = nullif(p_data ->> 'alamat', ''),
      desa = nullif(p_data ->> 'desa', ''),
      kecamatan = nullif(p_data ->> 'kecamatan', ''),
      kabupaten = nullif(p_data ->> 'kabupaten', ''),
      provinsi = nullif(p_data ->> 'provinsi', ''),
      tahun_anggaran = (p_data ->> 'tahun_anggaran')::int,
      nilai_bantuan = case when p_data ? 'nilai_bantuan' and app.tl_proyek(v_id) then (p_data ->> 'nilai_bantuan')::bigint else nilai_bantuan end,
      nomor_sk = nullif(p_data ->> 'nomor_sk', ''),
      nomor_pks = nullif(p_data ->> 'nomor_pks', ''),
      tanggal_pks = nullif(p_data ->> 'tanggal_pks', '')::date,
      tanggal_mulai = nullif(p_data ->> 'tanggal_mulai', '')::date,
      durasi_hari = nullif(p_data ->> 'durasi_hari', '')::int
    where id = v_id and kantor_id = app.kantor_saya();
    if not found then
      raise exception 'Proyek tidak ditemukan atau Anda tidak berhak mengubahnya' using errcode = '42501';
    end if;
  end if;

  -- Pejabat: yang tidak dikirim (atau namanya kosong) dihapus, sisanya disimpan
  delete from pejabat_proyek pj
  where pj.proyek_id = v_id
    and pj.peran not in (
      select e ->> 'peran' from jsonb_array_elements(p_pejabat) e where trim(coalesce(e ->> 'nama', '')) <> ''
    );
  insert into pejabat_proyek (proyek_id, peran, nama, nip)
  select v_id, e ->> 'peran', trim(e ->> 'nama'), nullif(trim(coalesce(e ->> 'nip', '')), '')
  from jsonb_array_elements(p_pejabat) e
  where trim(coalesce(e ->> 'nama', '')) <> ''
  on conflict (proyek_id, peran) do update set nama = excluded.nama, nip = excluded.nip;

  return v_id;
end $$;
revoke all on function public.simpan_proyek(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.simpan_proyek(uuid, jsonb, jsonb) to authenticated;

-- Nilai kontrak mengikuti total RAB (dihitung aplikasi: jumlah + PPN, dibulatkan) selama RAB terbuka.
create function public.sinkron_nilai_kontrak(p uuid, p_nilai bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya perencana proyek atau Team Leader yang bisa memperbarui nilai kontrak' using errcode = '42501';
  end if;
  if coalesce(p_nilai, -1) < 0 then
    raise exception 'Nilai kontrak tidak boleh negatif';
  end if;
  if not app.rab_terbuka(p) then
    raise exception 'RAB sudah terkunci; nilai kontrak mengikuti RAB yang dikunci';
  end if;
  update proyek set nilai_bantuan = p_nilai where id = p and nilai_bantuan is distinct from p_nilai;
end $$;
revoke all on function public.sinkron_nilai_kontrak(uuid, bigint) from public, anon;
grant execute on function public.sinkron_nilai_kontrak(uuid, bigint) to authenticated;

-- Kunci RAB: pengawas (setelah mengecek), perencana atau TL; nilai kontrak = total RAB yang dikunci.
create or replace function public.sahkan_rab(p uuid, p_nilai bigint default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_kurang text;
begin
  if not (app.punya_jabatan(p, 'pengawas') or app.punya_jabatan(p, 'perencana') or app.tl_proyek(p)) then
    raise exception 'Hanya pengawas, perencana proyek, atau Team Leader yang bisa mengunci RAB' using errcode = '42501';
  end if;
  perform 1 from proyek where id = p for update;
  if not app.rab_terbuka(p) then
    raise exception 'RAB sudah dikunci';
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
  update rab_item r set overhead_persen = a.overhead_persen
  from ahsp a where a.id = r.ahsp_id and r.proyek_id = p and r.overhead_persen is distinct from a.overhead_persen;
  update proyek set status_rab = 'disahkan',
    nilai_bantuan = case when coalesce(p_nilai, 0) > 0 then p_nilai else nilai_bantuan end
  where id = p;
end $$;
