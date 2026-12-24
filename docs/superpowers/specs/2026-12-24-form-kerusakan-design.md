# Form kerusakan per lantai

Disetujui 24 Desember 2026.

## Tujuan
Isian, rumus, dan hasil cetak sama dengan formulir Excel yang dipakai tim ("New FORM KERUSAKAN"), dengan bantuan pengisian.

## Keputusan
- Satu form per lantai (`kerusakan_lantai`, unik per bangunan dan lantai).
- 16 komponen dengan bobot Excel. Pondasi, listrik, dan air bersih dipilih dari kalimat baku.
- Kerusakan yang membahayakan keselamatan langsung menghasilkan Rusak berat. Kelas "Rusak total" tidak dipakai lagi.
- Kesimpulan baru keluar setelah semua komponen terisi. Excel menyimpulkan "Tidak Ada Kerusakan" untuk form kosong; ini sengaja tidak ditiru.
- Patokan uji: contoh Excel menghasilkan 47,36%, Rusak berat (`form-kerusakan-contoh.ts`).

## Pilihan yang ditimbang
- Mengubah tabel `kerusakan`: ditolak, karena web yang sedang berjalan masih memakainya.
- Tabel baru di sampingnya: dipilih. Form lama tetap utuh dan bisa dibuka serta dicetak.

## Belum dikerjakan
Foto per komponen, dan pengingat bila komponen rusak belum ada di RAB.
