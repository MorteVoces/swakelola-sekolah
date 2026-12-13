-- Pejabat diganti orang lain → tanda tangan lama dilepas, supaya dokumen tidak mencetak nama baru di atas TTD orang lama.
-- "Orang yang sama" = nama inti sama (tanpa gelar depan/belakang, huruf besar-kecil, spasi) dan NIP tidak berganti.
create function app.nama_inti(n text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(
    regexp_replace(lower(split_part(coalesce(n, ''), ',', 1)), '^\s*((hj|h|dr|drs|dra|ir|prof|ust|ustadz|kh)\.?\s+)+', ''),
    '\s+', ' ', 'g')
$$;

create or replace function public.simpan_proyek(p_id uuid, p_data jsonb, p_pejabat jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := p_id;
  v_kosong text := nullif(trim(coalesce(p_data ->> 'nama_sekolah', '')), '');
begin
  if v_id is null then
    insert into proyek (
      kantor_id, nama_sekolah, npsn, jenjang, alamat, desa, kecamatan, kabupaten, provinsi, tahun_anggaran,
      nilai_bantuan, nomor_sk, nomor_pks, tanggal_pks, tanggal_mulai, durasi_hari
    ) values (
      app.kantor_saya(), v_kosong, p_data ->> 'npsn', p_data ->> 'jenjang',
      nullif(p_data ->> 'alamat', ''), nullif(p_data ->> 'desa', ''), nullif(p_data ->> 'kecamatan', ''),
      nullif(p_data ->> 'kabupaten', ''), nullif(p_data ->> 'provinsi', ''), (p_data ->> 'tahun_anggaran')::int,
      (p_data ->> 'nilai_bantuan')::bigint, nullif(p_data ->> 'nomor_sk', ''), nullif(p_data ->> 'nomor_pks', ''),
      nullif(p_data ->> 'tanggal_pks', '')::date, nullif(p_data ->> 'tanggal_mulai', '')::date,
      nullif(p_data ->> 'durasi_hari', '')::int
    )
    returning id into v_id;
  else
    -- kantor_id tidak pernah diambil dari p_data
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
      nilai_bantuan = (p_data ->> 'nilai_bantuan')::bigint,
      nomor_sk = nullif(p_data ->> 'nomor_sk', ''),
      nomor_pks = nullif(p_data ->> 'nomor_pks', ''),
      tanggal_pks = nullif(p_data ->> 'tanggal_pks', '')::date,
      tanggal_mulai = nullif(p_data ->> 'tanggal_mulai', '')::date,
      durasi_hari = nullif(p_data ->> 'durasi_hari', '')::int
    where id = v_id;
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
  on conflict (proyek_id, peran) do update set nama = excluded.nama, nip = excluded.nip,
    ttd_path = case
      when trim(app.nama_inti(pejabat_proyek.nama)) <> trim(app.nama_inti(excluded.nama))
        or (pejabat_proyek.nip is not null and excluded.nip is not null and pejabat_proyek.nip <> excluded.nip)
      then null else pejabat_proyek.ttd_path end;

  return v_id;
end $$;

revoke all on function public.simpan_proyek(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.simpan_proyek(uuid, jsonb, jsonb) to authenticated;
