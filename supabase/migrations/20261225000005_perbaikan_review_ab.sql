-- Susulan review paket A: pencatat (dibuat_oleh/dibuat_pada) juga dijaga saat insert, sesuai konvensi 20261213000005.
drop trigger jaga_pencatat on public.rpd_pengaturan;
drop trigger jaga_pencatat on public.rpd_menu;
drop trigger jaga_pencatat on public.dokumen_sekolah;
create trigger jaga_pencatat before insert or update on public.rpd_pengaturan for each row execute function app.jaga_pencatat();
create trigger jaga_pencatat before insert or update on public.rpd_menu for each row execute function app.jaga_pencatat();
create trigger jaga_pencatat before insert or update on public.dokumen_sekolah for each row execute function app.jaga_pencatat();

-- Buku material: urutan dalam satu tanggal mengikuti urutan catat (bukan id acak).
-- Baris lama: masuk didahulukan dari keluar pada tanggal yang sama.
alter table public.material_mutasi add column dibuat_pada timestamptz not null default now();
update public.material_mutasi set dibuat_pada = dibuat_pada - interval '1 second' where jenis = 'masuk';
