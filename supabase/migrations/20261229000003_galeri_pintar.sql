-- Smart Gallery: foto bisa dipindah ke laporan harian tanggal lain (tanggal_laporan; kosong = tanggal foto diambil)
-- dan dimasukkan ke grup buatan sendiri (satu foto boleh di banyak grup; hapus grup tidak menghapus foto).
alter table public.foto add column tanggal_laporan date;
grant update (tanggal_laporan) on public.foto to authenticated;

create table public.foto_grup (
  id uuid primary key default gen_random_uuid(),
  proyek_id uuid not null references public.proyek (id) on delete cascade,
  nama text not null check (length(btrim(nama)) between 1 and 60),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  unique (id, proyek_id)
);
create index foto_grup_proyek_idx on public.foto_grup (proyek_id);
create index foto_grup_dibuat_oleh_idx on public.foto_grup (dibuat_oleh);

create table public.foto_grup_isi (
  grup_id uuid not null,
  foto_id uuid not null,
  proyek_id uuid not null,
  primary key (grup_id, foto_id),
  foreign key (grup_id, proyek_id) references public.foto_grup (id, proyek_id) on delete cascade,
  foreign key (foto_id, proyek_id) references public.foto (id, proyek_id) on delete cascade
);
create index foto_grup_isi_foto_idx on public.foto_grup_isi (foto_id, proyek_id);
create index foto_grup_isi_proyek_idx on public.foto_grup_isi (proyek_id);

do $$
declare t text;
begin
  foreach t in array array['foto_grup', 'foto_grup_isi'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (proyek_id in (select app.proyek_terlihat()))', t || '_lihat', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (proyek_id in (select app.proyek_unggah_foto()))', t || '_tambah', t);
    execute format('create policy %I on public.%I for update to authenticated using (proyek_id in (select app.proyek_unggah_foto())) with check (proyek_id in (select app.proyek_unggah_foto()))', t || '_ubah', t);
    execute format('create policy %I on public.%I for delete to authenticated using (proyek_id in (select app.proyek_unggah_foto()))', t || '_hapus', t);
  end loop;
end $$;

create trigger jaga_pencatat before insert or update on public.foto_grup for each row execute function app.jaga_pencatat();
create trigger riwayat after insert or update or delete on public.foto_grup for each row execute function app.catat_riwayat('id');
create trigger riwayat after insert or update or delete on public.foto_grup_isi for each row execute function app.catat_riwayat('grup_id,foto_id');
