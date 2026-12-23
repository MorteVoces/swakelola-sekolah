-- Keterangan bebas per pekerjaan di Backup volume (catatan atau pengingat cara menghitung). Tidak dicetak.
-- Hak akses dan penguncian mengikuti rab_item: hanya perencana/TL selama RAB draf dan tidak sedang menunggu dicek.
alter table public.rab_item add column keterangan_volume text not null default '' check (length(keterangan_volume) <= 500);
comment on column public.rab_item.keterangan_volume is 'Catatan perencana tentang cara menghitung volume pekerjaan ini';
