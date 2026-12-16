-- Dokumen proyek: repositori berkas & gambar proyek (bucket privat 'dokumen', path <proyek_id>/<acak>/<nama>).
-- Semua anggota proyek boleh mengunggah dan melihat; ubah nama/folder & hapus oleh pengunggah atau Team Leader.
create table public.berkas_proyek (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  folder text not null default 'lainnya' check (folder in ('kontrak', 'gambar', 'administrasi', 'laporan', 'foto', 'lainnya')),
  nama text not null check (btrim(nama) <> '' and length(nama) <= 200),
  path text not null unique,
  jenis_mime text not null default '' check (length(jenis_mime) <= 120),
  ukuran_byte bigint not null check (ukuran_byte between 0 and 20971520),
  keterangan text not null default '' check (length(keterangan) <= 500),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  constraint berkas_proyek_path_folder check (path like proyek_id::text || '/%')
);
create index berkas_proyek_proyek_idx on public.berkas_proyek (proyek_id, dibuat_pada desc);
create index berkas_proyek_dibuat_oleh_idx on public.berkas_proyek (dibuat_oleh);
alter table public.berkas_proyek enable row level security;
grant select, insert, delete on public.berkas_proyek to authenticated;
grant update (folder, nama, keterangan) on public.berkas_proyek to authenticated;
create policy berkas_proyek_lihat on public.berkas_proyek for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy berkas_proyek_tambah on public.berkas_proyek for insert to authenticated with check (proyek_id in (select app.proyek_terlihat()));
create policy berkas_proyek_ubah on public.berkas_proyek for update to authenticated
  using (proyek_id in (select app.proyek_tl()) or (dibuat_oleh = (select auth.uid()) and proyek_id in (select app.proyek_terlihat())))
  with check (proyek_id in (select app.proyek_terlihat()));
create policy berkas_proyek_hapus on public.berkas_proyek for delete to authenticated
  using (proyek_id in (select app.proyek_tl()) or (dibuat_oleh = (select auth.uid()) and proyek_id in (select app.proyek_terlihat())));
create trigger jaga_pencatat before insert or update on public.berkas_proyek for each row execute function app.jaga_pencatat();
create trigger riwayat after insert or update or delete on public.berkas_proyek for each row execute function app.catat_riwayat('id');

insert into storage.buckets (id, name, public) values ('dokumen', 'dokumen', false) on conflict (id) do nothing;
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'storage' and table_name = 'buckets' and column_name = 'file_size_limit') then
    execute $q$update storage.buckets set file_size_limit = 20971520 where id = 'dokumen'$q$;
  end if;
end $$;
-- Seperti bucket foto: TL kantor tetap bisa melihat & menghapus berkas proyek yang sudah dihapus (dan berkas tanpa folder proyek).
create policy dokumen_obj_lihat on storage.objects for select to authenticated
  using (bucket_id = 'dokumen' and (
    app.proyek_dari_path(name) in (select app.proyek_terlihat())
    or ((select app.is_team_leader()) and app.proyek_terhapus_di_kantor_saya(app.proyek_dari_path(name)))
    or ((select app.is_team_leader()) and app.proyek_dari_path(name) is null)
  ));
create policy dokumen_obj_tambah on storage.objects for insert to authenticated
  with check (bucket_id = 'dokumen' and app.proyek_dari_path(name) in (select app.proyek_terlihat()));
create policy dokumen_obj_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'dokumen' and (
    app.proyek_dari_path(name) in (select app.proyek_tl())
    or (owner_id = (select auth.uid())::text and app.proyek_dari_path(name) in (select app.proyek_terlihat()))
    or ((select app.is_team_leader()) and app.proyek_terhapus_di_kantor_saya(app.proyek_dari_path(name)))
    or ((select app.is_team_leader()) and app.proyek_dari_path(name) is null)
  ));

-- Penyapu berkas dokumen tanpa baris berkas_proyek (unggahan yang pencatatannya gagal, hapus yang setengah jalan, proyek terhapus).
create function public.dokumen_yatim(batas int default 200) returns table (name text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not app.is_team_leader() then
    raise exception 'Hanya Team Leader yang bisa membersihkan berkas' using errcode = '42501';
  end if;
  return query
    select o.name from storage.objects o
    where o.bucket_id = 'dokumen'
      and greatest(o.created_at, coalesce(o.updated_at, o.created_at)) < now() - interval '1 day'
      and not exists (select 1 from berkas_proyek b where b.path = o.name)
      and (
        app.proyek_dari_path(o.name) in (select app.proyek_tl())
        or app.proyek_terhapus_di_kantor_saya(app.proyek_dari_path(o.name))
        or app.proyek_dari_path(o.name) is null
      )
    order by o.created_at
    limit greatest(1, least(batas, 1000));
end $$;
revoke all on function public.dokumen_yatim(int) from public, anon;
grant execute on function public.dokumen_yatim(int) to authenticated;

-- Foto eksterior bangunan: satu foto galeri per sisi (tampak depan/belakang/kanan/kiri), dicetak di laporan pendahuluan.
alter table public.foto add constraint foto_id_proyek_unik unique (id, proyek_id);
create table public.foto_eksterior (
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  sisi text not null check (sisi in ('depan', 'belakang', 'kanan', 'kiri')),
  foto_id uuid not null,
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  primary key (proyek_id, sisi),
  foreign key (foto_id, proyek_id) references public.foto (id, proyek_id) on delete cascade
);
create index foto_eksterior_foto_idx on public.foto_eksterior (foto_id, proyek_id);
create index foto_eksterior_dibuat_oleh_idx on public.foto_eksterior (dibuat_oleh);
alter table public.foto_eksterior enable row level security;
grant select, insert, update, delete on public.foto_eksterior to authenticated;
create policy foto_eksterior_lihat on public.foto_eksterior for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy foto_eksterior_tambah on public.foto_eksterior for insert to authenticated with check (proyek_id in (select app.proyek_unggah_foto()));
create policy foto_eksterior_ubah on public.foto_eksterior for update to authenticated
  using (proyek_id in (select app.proyek_unggah_foto())) with check (proyek_id in (select app.proyek_unggah_foto()));
create policy foto_eksterior_hapus on public.foto_eksterior for delete to authenticated using (proyek_id in (select app.proyek_unggah_foto()));
create trigger jaga_pencatat before insert or update on public.foto_eksterior for each row execute function app.jaga_pencatat();
create trigger riwayat after insert or update or delete on public.foto_eksterior for each row execute function app.catat_riwayat('proyek_id,sisi');
