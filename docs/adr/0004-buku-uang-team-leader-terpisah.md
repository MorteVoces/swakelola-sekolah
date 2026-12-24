# Uang Team Leader dicatat di buku sendiri

Status: diputuskan 24 Desember 2026. Migrasi `20270104000001_team_leader.sql`.

Team Leader mencatat uang masuk dan keluarnya per proyek di tabel `uang_tl`, bukan di `transaksi`. Hanya Team Leader yang bisa membaca catatan, riwayat, dan foto buktinya; Admin, pengawas, dan perencana tidak. Buku resmi sekolah tidak pernah membaca tabel ini, karena isinya bukan uang sekolah.

Foto bukti disimpan di bucket `uang-tl`, bukan `dokumen`, karena isi `dokumen` terbaca semua anggota proyek. Kalau satu kantor punya beberapa Team Leader, mereka berbagi buku yang sama dan nama pencatatnya tampil.

Buku ini tetap bisa diisi setelah proyek diarsipkan, sedangkan data proyek lainnya hanya bisa dibaca.

Rencana uang (cashflow) punya tabel sendiri, `uang_tl_rencana`, supaya uang yang belum terjadi tidak pernah tercampur di jumlah catatan. Rencana dianggap terjadi bila ada satu catatan yang menunjuknya; menghapus catatan itu membuka rencananya lagi.
