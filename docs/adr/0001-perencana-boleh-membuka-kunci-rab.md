# Perencana boleh membuka kunci RAB dan kurva S sampai pekerjaan lapangan mulai

Status: diputuskan 23 Desember 2026. Sebelumnya hanya Team Leader yang bisa membuka RAB atau kurva S yang terkunci. Ditegakkan di migrasi `20261231000001_rab_lembar_dan_minta_dicek.sql`.

Perencana boleh mengunci dan membuka RAB serta kurva S sendiri selama proyek belum punya laporan harian, MC 0%, atau CCO. Setelah itu RAB hanya berubah lewat CCO dan kurva S lewat revisi jadwal, atau dibuka Team Leader. Sebelum lapangan mulai belum ada catatan yang bergantung pada keduanya, jadi menunggu Team Leader hanya memperlambat; sesudahnya, progres dan nilai kontrak bisa berubah tanpa jejak.

## Considered Options

- Perencana boleh membuka kapan saja: ditolak karena mengubah angka proyek yang sudah berjalan.
- Perencana hanya boleh menarik RAB sebelum dikunci pengawas: ditolak karena koreksi kecil di tahap perencanaan selalu menunggu Team Leader.
