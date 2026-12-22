# Tahap 2 — Material dan Upah, AHSP A–F, impor Excel PAUD Kenanga

Sumber: bug report Morte 22 Des 2026 11:14 (BUG-01, 02, 04) + pesan Rama "excel yang harus bisa kebaca otomatis di rab"
(file contoh `RAB - RUANGAN - PAUD KENANGA.xlsx`, tidak di-commit). Tahap 1 (report 11:02 + masukan Rama) sudah live.

## Keputusan (ruling)
- Kategori sumber daya = kolom teks `sumber_daya.kategori` (boleh kosong, ≤ 80). Bawaan tampilan: upah → "Upah tenaga kerja",
  alat → "Sewa alat", bahan tanpa kategori → "Lain-lain". Tab "Sumber daya & harga" diganti nama "Material dan Upah".
- Overhead + profit per AHSP: `ahsp.overhead_persen` 0–10 (bawaan 0, sesuai Excel tim yang memakai 0). Harga satuan
  F = round(D × (1 + OP/100)), D = Σ koefisien × harga. Saat RAB disahkan OP dibekukan ke `rab_item.overhead_persen`
  (seperti komponen ke `rab_item_komponen`); selama draf memakai nilai AHSP terkini.
- Impor workbook: sheet "Bahan" (upah, alat, bahan per kategori) + "Analisa Harga" (blok per AHSP: A tenaga, B bahan,
  C alat, E O&P) masuk pustaka Custom kantor dengan harga daerah/tahun RAB proyek; sheet RAB per ruang jadi menu.
  Sheet yang dirujuk sheet REKAP/RECAP dicentang otomatis; sheet lain bisa dicentang manual (file tim berisi sheet sisa).
  Item dicocokkan ke AHSP lewat kode; kode tanpa analisa (LS.*) jadi harga langsung. Sub-judul angka (mis. "Sloof 15/20")
  menjadi awalan uraian. Sheet BV (perhitungan volume) best-effort: baris L = a × b … menjadi rumus backup volume.

## Tugas
1. Kategori + "Material dan Upah" (migrasi kolom & RPC impor, UI berkelompok per kategori + saring jenis/kategori, tambah per kategori).
2. O&P per AHSP (migrasi, snapshot saat sahkan, hitung di ahsp-core/analisa-core/RAB) + form & tabel AHSP format A–F.
3. Impor workbook (parser murni + tes dengan potongan baris nyata, panel impor di halaman RAB).
4. Uji penuh, migrasi Supabase, push, laporan.
