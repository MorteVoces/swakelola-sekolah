# Tahap 2 — Material dan Upah, AHSP A–F, impor Excel PAUD Kenanga

Sumber: bug report Morte 22 Des 2026 11:14 (BUG-01, 02, 04) + pesan Rama "excel yang harus bisa kebaca otomatis di rab"
(file contoh `RAB - RUANGAN - PAUD KENANGA.xlsx`, tidak di-commit). Tahap 1 (report 11:02 + masukan Rama) sudah live.

**Status: selesai (22 Des 2026).** Tugas 1–2 di commit `4c2955e` (migrasi `kategori_overhead`), tugas 3 di commit `f53ff0a` (tanpa migrasi).

## Keputusan (ruling)
- Kategori sumber daya = kolom teks `sumber_daya.kategori` (boleh kosong, ≤ 80). Bawaan tampilan: upah → "Upah tenaga kerja",
  alat → "Sewa alat", bahan tanpa kategori → "Material lain-lain". Tab "Sumber daya & harga" diganti nama "Material dan Upah".
- Overhead + profit per AHSP: `ahsp.overhead_persen` 0–10 (bawaan 0, sesuai Excel tim yang memakai 0). Harga satuan
  F = round(D × (1 + OP/100)), D = Σ koefisien × harga. Saat RAB disahkan OP dibekukan ke `rab_item.overhead_persen`
  (seperti komponen ke `rab_item_komponen`); selama draf memakai nilai AHSP terkini.
- Impor workbook: sheet "Bahan" (upah, alat, bahan per kategori) + "Analisa Harga" (blok per AHSP: A tenaga, B bahan,
  C alat, E O&P) masuk **pustaka acuan baru** bernama "Excel {sekolah} {tahun}" (nama sama dipakai ulang, jadi impor
  ulang memperbarui), harga untuk daerah/tahun RAB proyek, lalu pustaka itu dipasang sebagai acuan RAB; sheet RAB per
  ruang jadi menu. Alasan: pustaka Custom hanya satu per kantor dan bisa berisi kerja lain; acuan per file tidak menimpa.
  Sheet yang dirujuk sheet REKAP/RECAP dicentang otomatis; sheet lain bisa dicentang manual (file tim berisi sheet sisa).
- Harga sumber daya = harga yang paling sering dipakai di analisa (Excel tim kadang beda antara sheet Bahan dan analisa);
  selisihnya dicatat di daftar catatan impor.
- Item ditautkan ke AHSP hanya jika harga satuan F sama dengan harga di sheet (±Rp1); selain itu harga langsung
  (`harga_manual`) + catatan. Jadi total RAB hasil impor sama dengan Excel. Sub-judul angka (mis. "Sloof 15/20")
  menjadi awalan uraian. Selisih total sheet vs baris "JUMLAH" Excel > Rp1.000 dicatat.
- Sheet BV (perhitungan volume) **tidak diimpor**: volume diambil dari sheet RAB; backup volume rencana diisi di app.

## Tugas
1. Kategori + "Material dan Upah" (migrasi kolom & RPC impor, UI berkelompok per kategori + saring jenis/kategori, tambah per kategori).
2. O&P per AHSP (migrasi, snapshot saat sahkan, hitung di ahsp-core/analisa-core/RAB) + form & tabel AHSP format A–F.
3. Impor workbook (parser murni + tes dengan potongan baris nyata, panel impor di halaman RAB).
4. Uji penuh, migrasi Supabase, push, laporan.
