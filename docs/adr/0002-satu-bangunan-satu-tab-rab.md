# Satu bangunan satu tab RAB, dan harga lumpsum boleh diketik

Status: diputuskan 24 Desember 2026. Ditegakkan di migrasi `20261231000003_bangunan_tkdn_jenjang.sql`.

RAB dibagi per bangunan, masing-masing satu tab dengan nomor yang mulai lagi dari I, a, dan 1, supaya sama dengan file Excel tim yang memakai satu sheet per bangunan. Rekap, RPD, dan kurva S tetap gabungan satu proyek. RPD disusun dari kategori bangunan: Management menjadi biaya administrasi (B) dan Mebeler menjadi C. Persen biaya administrasi hanya dipakai selama RAB belum punya bangunan Management, supaya biayanya tidak terhitung dua kali.

Harga satuan tetap berasal dari analisa, kecuali item lumpsum (Ls): harganya diketik di RAB karena berbeda per bangunan dan tidak punya analisa. Item seperti ini tidak dimasukkan ke pustaka Custom.

TKDN hanya informasi. Persennya diisi per harga dasar dan mengalir ke analisa, RAB, Rekap, dan RPD, tetapi tidak pernah mengubah harga, nilai kontrak, atau kurva S. Kolomnya tersembunyi sampai dinyalakan per proyek.

## Considered Options

- Jumlah pada satu bangunan (3 ruang kelas sebagai satu tab dikali tiga): ditolak karena volume tiap ruang bisa berbeda; bangunan yang sama dibuat dengan Duplikat atau Samakan.
- Lumpsum sebagai analisa di Custom: ditolak karena harganya berubah di setiap bangunan.
