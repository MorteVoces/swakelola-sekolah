-- Masukan tim: rekap RAB selalu memakai PPN (tanpa saklar). Pengaturan baru PPN aktif; RAB draf yang ada ikut aktif.
-- RAB yang sudah disahkan tidak diubah (nilainya sudah disepakati).
alter table public.rab_pengaturan alter column ppn_aktif set default true;
update public.rab_pengaturan g set ppn_aktif = true
from public.proyek p where p.id = g.proyek_id and p.status_rab = 'draf' and not g.ppn_aktif;
