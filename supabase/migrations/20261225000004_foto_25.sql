-- Dokumentasi MC: tonggak foto 0%, 25%, 50%, 100% (ala RumpakaSupervisor). Tambah tahap 25%.
alter table public.foto drop constraint foto_tahap_check;
alter table public.foto add constraint foto_tahap_check check (tahap in ('nol', 'dua_lima', 'progres', 'lima_puluh', 'seratus'));
