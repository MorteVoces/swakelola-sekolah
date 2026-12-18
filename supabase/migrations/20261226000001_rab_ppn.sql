-- PPN di rekap RAB (default mati: AHSP swakelola tanpa PPN). Ditulis lewat kebijakan rab_pengaturan yang ada
-- (perencana/TL selagi RAB draf), jadi ikut terkunci saat RAB disahkan.
alter table public.rab_pengaturan
  add column ppn_aktif boolean not null default false,
  add column ppn_persen numeric(5, 2) not null default 11 check (ppn_persen between 0 and 100);
