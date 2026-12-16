-- RPD (Rencana Penggunaan Dana) format klien. Nilai fisik dihitung dari RAB (tanpa PPN), jadi yang disimpan hanya
-- isian perencana: persen biaya administrasi, volume/satuan tampilan per menu, dan mebelair per menu. Ditulis Perencana atau TL.
create table public.rpd_pengaturan (
  proyek_id uuid primary key references public.proyek (id) on delete cascade,
  persen_perencanaan numeric(6, 3) not null default 2.28 check (persen_perencanaan between 0 and 100),
  persen_pengawasan numeric(6, 3) not null default 2.75 check (persen_pengawasan between 0 and 100),
  persen_pengelolaan numeric(6, 3) not null default 3.10 check (persen_pengelolaan between 0 and 100),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now()
);
create index rpd_pengaturan_dibuat_oleh_idx on public.rpd_pengaturan (dibuat_oleh);

create table public.rpd_menu (
  menu_id uuid primary key,
  proyek_id uuid not null,
  volume numeric(14, 3) check (volume is null or volume > 0),
  satuan text check (satuan is null or length(satuan) <= 20),
  mebelair bigint not null default 0 check (mebelair >= 0),
  dibuat_oleh uuid references public.pengguna (id) default auth.uid(),
  dibuat_pada timestamptz not null default now(),
  foreign key (menu_id, proyek_id) references public.rab_menu (id, proyek_id) on delete cascade
);
create index rpd_menu_fk_idx on public.rpd_menu (menu_id, proyek_id);
create index rpd_menu_proyek_idx on public.rpd_menu (proyek_id);
create index rpd_menu_dibuat_oleh_idx on public.rpd_menu (dibuat_oleh);

alter table public.rpd_pengaturan enable row level security;
alter table public.rpd_menu enable row level security;
grant select, insert, update, delete on public.rpd_pengaturan, public.rpd_menu to authenticated;

create policy rpd_pengaturan_lihat on public.rpd_pengaturan for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy rpd_pengaturan_tambah on public.rpd_pengaturan for insert to authenticated with check (proyek_id in (select app.proyek_perencana()));
create policy rpd_pengaturan_ubah on public.rpd_pengaturan for update to authenticated
  using (proyek_id in (select app.proyek_perencana())) with check (proyek_id in (select app.proyek_perencana()));
create policy rpd_pengaturan_hapus on public.rpd_pengaturan for delete to authenticated using (proyek_id in (select app.proyek_perencana()));

create policy rpd_menu_lihat on public.rpd_menu for select to authenticated using (proyek_id in (select app.proyek_terlihat()));
create policy rpd_menu_tambah on public.rpd_menu for insert to authenticated with check (proyek_id in (select app.proyek_perencana()));
create policy rpd_menu_ubah on public.rpd_menu for update to authenticated
  using (proyek_id in (select app.proyek_perencana())) with check (proyek_id in (select app.proyek_perencana()));
create policy rpd_menu_hapus on public.rpd_menu for delete to authenticated using (proyek_id in (select app.proyek_perencana()));

create trigger jaga_pencatat before update on public.rpd_pengaturan for each row execute function app.jaga_pencatat();
create trigger jaga_pencatat before update on public.rpd_menu for each row execute function app.jaga_pencatat();
create trigger riwayat after insert or update or delete on public.rpd_pengaturan for each row execute function app.catat_riwayat('proyek_id');
create trigger riwayat after insert or update or delete on public.rpd_menu for each row execute function app.catat_riwayat('menu_id');

-- Susulan review dokumen sekolah: pencatat & waktu buat tidak boleh diubah lewat update.
create trigger jaga_pencatat before update on public.dokumen_sekolah for each row execute function app.jaga_pencatat();
