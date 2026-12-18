# Desain: Finalisasi alur Perencana & Pengawas

Tanggal: 18 Des 2026 · Sumber: masukan Rama (grup "Skandal Swakelola", 18 Des), bug report Morte `BUG_REPORT_general_20261218_0628`, checklist persetujuan yang dibalas Rama.
Acuan tertinggi tetap `2026-12-10-revit-sekolah-design.md`; dokumen ini menimpanya untuk bagian yang disebut di sini.

## 1. Maksud dan alasan

Tim menilai alur perencana dan pengawas "masih unuseable, bingung". RAB tampil sebagai kotak-kotak terpisah per menu, cara mengubahnya tidak jelas (RAB yang sudah disahkan terkunci tanpa penjelasan yang terlihat), kurva S diisi minggu mulai/selesai satu per satu, dan laporan harian serba manual. Rama minta dua peran ini difinalkan dulu, meniru pola RumpakaSupervisor yang sudah terbukti enak dipakai, sebelum dokumen admin dikerjakan.

Ukuran berhasil: orang lapangan bisa mengisi RAB dari kosong, menyusun kurva S, dan melapor harian/mingguan tanpa diajari, tanpa kehilangan isian karena salah klik.

## 2. Tujuan, bukan tujuan, anti-tujuan

Tujuan
- RAB satu tabel daftar seperti Rumpaka, ubah angka langsung di sel, tambah item lewat form ala Rumpaka termasuk membuat analisa baru di tempat.
- Kurva S rencana diisi dengan usulan otomatis + grid minggu yang bisa diklik, istilah sama dengan Rumpaka.
- Pengawas bisa lapor harian atau langsung per minggu (adaptasi Rumpaka), untuk lebih dari satu sekolah.
- Menu bawah per peran berisi hanya pekerjaan peran itu; tombol "+" hanya ada bila berguna.
- Semua form dikelompokkan, berkontras per kelompok, dan diberi keterangan "Digunakan untuk: …".
- Pengaman isian terhadap salah klik, salah isi, salah simpan.
- Simulasi alur dan flowchart tanggung jawab data yang dipahami orang awam.

Bukan tujuan (sekarang)
- Isi dokumen admin (PBJ, buku, kuitansi). Yang dikerjakan untuk admin hanya penataan menunya.
- Perubahan logika keuangan, AHSP resmi, atau format cetak yang sudah ada (kecuali yang disebut di sini).

Anti-tujuan (gagal walau "jalan")
- Form atau kolom isian bertambah banyak.
- Isian hilang karena salah klik, pindah halaman, atau klik ganda.
- Perencana masih bisa mengubah RAB / kurva S setelah disahkan.
- Menu peran lain muncul di peran yang tidak mengerjakannya (kecuali mode "intip, lihat saja").

## 3. Keputusan yang sudah disetujui

Dari checklist yang dibalas Rama (18 Des 2026):

1. Halaman RAB hanya dua tab: **RAB** | **Rekap + PPN**.
2. Tombol yang tidak berhubungan dengan RAB dipindah: Cetak RAB & Excel → menu Cetak; Kebutuhan material → Keuangan; Backup volume → Kontrak. "Kembali ke proyek" dihapus.
3. RAB satu tabel panjang seperti Rumpaka: Menu → Kelompok → item, dengan subtotal tiap kelompok. Kolom: No, Uraian, Sat, Volume, Harga satuan, Jumlah, Bobot, Aksi.
4. Klik angka volume → ketik → Enter simpan, Esc batal. Harga satuan item analisa dihitung otomatis; yang bisa diketik hanya harga item lumpsum.
5. Tambah item seperti Rumpaka: uraian diketik manual; kode analisa & harga satuan dipilih dari dropdown database (AHSP resmi atau custom) yang bisa dicari; bila belum ada, klik **Tambah item** di tempat → jendela analisa format standar (pekerja, bahan, alat, dll.) diisi di situ, disimpan ke AHSP custom, lalu langsung dipakai item baru. Item lumpsum/ls: harga satuan diisi langsung. Sisanya rumus otomatis.
6. RAB yang sudah disahkan tidak bisa diubah perencana (termasuk lewat CCO); perubahan harus oleh **pengawas** (CCO). Begitu juga kurva S rencana. Bila mendesak tetap harus izin Team Leader.
   - Tafsiran: kata "habisa" di balasan Rama dibaca "gabisa". Perlu dikonfirmasi di paket persetujuan berikutnya.
7.–10. Tidak dibalas khusus; dianggap disetujui: kurva S usulan otomatis + grid klik; layar "Isi minggu ini"; mode harian tetap ada; material/progres/realisasi/deviasi tidak diketik pengawas.
- a. Pengawas bisa dua-duanya: harian atau langsung per minggu, adaptasi Rumpaka.
- b. Satu pengawas bisa memegang lebih dari satu sekolah.

Tambahan Rama (18 Des, 14.59–15.05):
- Floatbar/tombol "+" dihapus di perencana dan admin, atau dipertahankan hanya bila menjadi jalan pintas yang krusial. Di pengawas fungsinya dioptimalkan.
- Menu bawah disesuaikan dengan yang harus diisi tiap peran (Perencana: RAB, Analisa, AHSP, HSPK; Admin: dokumen PBJ dll.).
- UI di-upgrade: jangan kebanyakan form; bila perlu dipisah, dikategorikan, diberi kontras per grup, dan keterangan kecil "Form ini digunakan untuk: …".
- Simulasikan alur perencana & pengawas; pastikan pengaman isian (salah klik, salah isi, salah simpan) ditangani dengan baik dan natural.
- Dari hasil simulasi, buat flowchart grafis keterkaitan data antara Team Leader, pengawas, perencana (admin bila bisa): data apa terhubung ke apa, siapa bertanggung jawab atas data apa.
- Penempatan menu tertata rapi supaya menu mudah dicari.

## 4. Pendekatan yang dipertimbangkan

- **A. Langsung bangun bertahap**, tiap tahap langsung dicoba Rama. Tercepat ada barang asli; beda persepsi baru ketahuan setelah dibangun.
- **B. Gambar layar kunci + draf flowchart dulu, disetujui Rama, baru bangun bertahap.** Satu putaran persetujuan tambahan, tapi beda persepsi ketahuan sebelum koding. **Dipilih Haidar** ("Gas aja" atas rekomendasi B), karena masalah sebelumnya adalah salah persepsi dan layar paling rawan justru yang baru (jendela analisa, menu per peran).
- C. Simulasi & flowchart dulu sebelum UI. Ditolak: terlalu lama sebelum ada yang bisa dilihat, dan Rama minta flowchart dari hasil simulasi.

## 5. Rancangan

### 5.1 Menu bawah per peran (dock)

Usulan (keputusan builder, menunggu persetujuan lewat gambar layar):

| Peran | Tab dock | Tombol "+" |
|---|---|---|
| Perencana | Dashboard · RAB (RAB, Analisis kerusakan) · Analisa (AHSP, HSPK/harga dasar) · Kurva S · Cetak | Tidak ada |
| Pengawas | Dashboard · Laporan (Harian/Mingguan, Galeri) · **+** · Kontrak (MC 0%, Backup volume, CCO, Revisi jadwal) · Cetak | Ada: Isi laporan minggu ini · Isi harian hari ini · Unggah foto |
| Admin | Dashboard · Keuangan · PBJ · Logistik · Cetak | Tidak ada |
| Team Leader | Semua tab per kelompok; "Perlu persetujuan" (CCO, revisi jadwal, buka kunci) tampil di Dashboard | Tidak ada |

- Pengguna dengan beberapa jabatan mendapat gabungan tab; "+" muncul bila salah satunya pengawas.
- Mode "intip" tetap: menu peran lain tampil bertanda lihat saja.
- Pengawas dengan beberapa sekolah: layar awalnya "Sekolah saya" berisi status minggu ini per sekolah (sudah/belum diisi, deviasi), ketuk → laporan sekolah itu.

### 5.2 Halaman RAB (perencana)

- Kepala: judul, badge status, total RAB. Dua tab: RAB | Rekap + PPN. Tidak ada tombol lain.
- **Tabel tunggal**. Baris menu ("A. Rehabilitasi Ruang Kelas 1 · 1 ruang"), baris kelompok ("I. Pekerjaan atap"), item ("1, 2, …"), baris "Jumlah I" dan "Jumlah A". Kolom sesuai keputusan 3. Kolom Aksi: naik/turun, ubah (uraian/analisa/kelompok), hapus.
- **Ubah di sel** (pola `rab-inline-edit.js` Rumpaka): klik angka → kotak isian berisi angka lama (teks terseleksi), Enter atau keluar kotak = simpan bila berubah, Esc = batal; format angka Indonesia; angka tidak valid → kembali ke angka lama + pesan. Baris terakhir yang diubah disorot. Volume dari backup volume tampil sebagai tautan "backup" (tidak diketik).
- **Tambah item**: baris "+ Tambah item" di akhir tiap kelompok dan menu, membuka form sebaris/panel:
  - Uraian pekerjaan (diketik).
  - Jenis: Analisa | Lumpsum.
  - Analisa: dropdown bisa dicari (kode, uraian, satuan, harga satuan), saring Resmi/Custom. Uraian bisa diisi otomatis dari analisa terpilih bila masih kosong.
  - Di bawah hasil pencarian selalu ada "**Tambah analisa baru**" → jendela analisa (5.3).
  - Lumpsum: satuan (default "ls"), harga satuan diketik.
  - Volume (opsional saat tambah; bisa diisi di sel).
  - Kelompok terisi otomatis dari jenis pekerjaan analisa; bisa diganti lewat Aksi → ubah. Kotak centang "Atur kelompok pekerjaan" dihapus.
- **Tambah menu** di paling bawah (kategori, nama, jumlah, satuan), seperti sekarang.
- **Rekap + PPN**: per menu (A, B, …) jumlah, total, PPN (saklar + persen; default mati karena AHSP swakelola tanpa PPN — keputusan builder, bisa diubah Rama), total + PPN, pembulatan, terbilang.
- **Kunci setelah disahkan**: pita di atas tabel: "RAB sudah disahkan {tanggal}. Perubahan hanya lewat CCO oleh pengawas. Mendesak? Minta Team Leader membuka kunci." Semua sel jadi teks biasa. TL melihat tombol "Buka kunci". Penegakan juga di database (RLS/trigger), bukan hanya tampilan.
- RAB kosong: satu kartu pembuka "Mulai RAB" (pilih daerah & tahun harga → tambah menu pertama), bukan tabel kosong berkotak-kotak.

### 5.3 Jendela analisa baru (AHSP custom)

- Kepala: kode (usulan otomatis berawalan custom, bisa diubah), uraian, satuan.
- Tiga bagian berkontras: **A. Tenaga kerja**, **B. Bahan**, **C. Peralatan**. Tiap baris: cari sumber daya (dari HSPK/harga dasar), koefisien; satuan, harga dasar, dan jumlah otomatis. "+ Tambah baris" per bagian.
- Ringkasan: A, B, C, D = A+B+C, harga satuan (= D, tanpa overhead, sesuai aturan swakelola yang berlaku).
- Sumber daya yang belum ada di HSPK: tambah di tempat (nama, jenis, satuan, harga dasar daerah ini).
- Simpan → masuk AHSP custom kantor → langsung terpilih di form tambah item.
- Keterangan bawah judul: "Digunakan untuk: membuat analisa harga satuan baru yang belum ada di AHSP resmi."

### 5.4 Kurva S rencana

- Halaman "Kurva S" (perencana): grafik kurva S di atas (bisa dilipat), lalu grid **item × minggu** dikelompokkan per menu/kelompok (baris ringkasan tidak bisa diklik). Kolom kiri: Item pekerjaan, Bobot (%), Mulai, Selesai.
- Pertama kali dibuka: **usulan otomatis** dari urutan kelompok kerja + bobot RAB + durasi proyek (`tanggal_mulai`, `durasi_hari`), seperti `buildAutoScheduleProposal` Rumpaka. Pesan: "Usulan otomatis. Periksa, sesuaikan, lalu simpan."
- Klik sel minggu item = nyala/mati (bobot item dibagi rata ke minggu yang menyala; boleh jeda). Mode "Edit angka": ketik % per minggu per item, total item tetap 100%.
- Istilah disamakan dengan Rumpaka (bug Morte BUG-01): Jadwal pelaksanaan, Minggu ke-n, Bobot (%), Rencana, Realisasi, Deviasi, Mulai, Selesai.
- **Status**: Draf → Disahkan (oleh perencana, butuh RAB sudah sah). Setelah disahkan: perencana tidak bisa mengubah; perubahan = **Revisi jadwal** oleh pengawas (versi baru dengan alasan, versi lama diarsipkan), mendesak → izin TL (buka kunci).
- Butuh perubahan data: nilai per item per minggu (bukan hanya mulai/selesai) + versi jadwal dengan status. Bentuk tabel diserahkan ke builder.

### 5.5 Pengawas: laporan harian & mingguan

- Halaman Laporan per sekolah dengan saklar **Harian | Mingguan** (diingat per proyek).
- **Mingguan**: daftar minggu (rencana & realisasi kumulatif, deviasi, status sudah/belum diisi). Ketuk minggu → layar penuh **Isi mingguan** dengan tab:
  - Progres: pilih tanggal kerja (chip), item dikelompokkan per menu/kelompok; item yang dijadwalkan minggu ini di atas, lainnya terlipat; item 100% disembunyikan. Per item: Vol. kontrak, s/d minggu lalu, Vol. minggu ini **atau** % progres, Kumulatif, Sisa.
  - Tenaga & cuaca: per hari sekali ketuk (cuaca), jumlah tenaga per jenis terisi dari hari sebelumnya.
  - Alat & bahan: alat dari pemakaian terakhir (chip); bahan ditampilkan dari catatan logistik admin (bukan diketik pengawas).
  - Foto: unggah (kompres di HP, antre offline seperti sekarang), tanggal otomatis.
  - Satu tombol simpan; isian disebar ke laporan harian tanggal kerja terpilih.
  - Pindah minggu dengan isian belum disimpan → tanya Simpan & pindah / Pindah tanpa simpan / Batal.
- **Harian**: satu tanggal, isi sama dengan satu hari dari Isi mingguan (progres item, cuaca, tenaga, alat, foto, catatan, kendala).
- Progres, kurva S realisasi, deviasi dihitung otomatis.
- Pengawas juga memegang: MC 0%, Backup volume, CCO (usulan; disetujui TL), Revisi jadwal.

### 5.6 Aturan form (semua halaman yang disentuh)

- Isian dikelompokkan dalam kartu; tiap kelompok punya pita judul berkontras (token warna yang ada) dan keterangan kecil "Digunakan untuk: …".
- Hanya isian yang memang harus diketik manusia; sisanya otomatis atau dipilih.
- Galat di bawah field, label selalu terlihat (aturan CLAUDE.md).

### 5.7 Pengaman isian

- Simpan otomatis + draf lokal untuk form panjang (pola `useSimpanOtomatis` + draf harian yang sudah ada), penjaga keluar halaman.
- Setiap simpan/hapus memberi toast dengan **Urungkan**; hapus baris bernilai minta konfirmasi dengan nama itemnya; item yang sudah punya realisasi tidak bisa dihapus.
- Ubah di sel: Esc selalu batal, angka tidak valid tidak pernah tersimpan, klik pada sel terisi tidak mengosongkannya.
- Tombol simpan nonaktif selama menyimpan (anti klik ganda).
- Peringatan (bukan blokir) untuk nilai janggal: volume minggu ini melebihi sisa, bobot minggu total bukan 100%.
- Riwayat perubahan + urungkan yang sudah ada tetap berlaku.

### 5.8 Simulasi & flowchart

- **Draf flowchart** (paket persetujuan sekarang): siapa memegang data apa (TL, perencana, pengawas, admin) dan alirannya (RAB → kurva S → laporan → realisasi/deviasi → CCO/revisi → dokumen).
- **Simulasi** (setelah dibangun): skenario otomatis di peramban untuk perencana (proyek baru → RAB dari kosong → analisa baru → sahkan → kurva S → sahkan) dan pengawas (isi mingguan, harian, foto, CCO, revisi jadwal), ditambah skenario salah klik, salah isi, pindah halaman, klik ganda, offline. Hasilnya catatan temuan + flowchart final.

## 6. Batasan

- Aturan CLAUDE.md swakelola (token warna, `components.css`, satu `.btn-primary` per area, ikon SVG + aria-label, `.num`, input ≥16px, Sentence case, `npm run typecheck && npm test` sebelum commit).
- Uang bigint rupiah; volume/koefisien numeric.
- Kunci RAB/jadwal dan hak per peran ditegakkan RLS/trigger + dites di `tests/db/`.
- Supabase Free (batas storage/egress tetap).
- Logika Rumpaka dipindahkan sebagai pola, bukan disalin tampilannya mentah (app ini React).

## 7. Urutan kerja

0. Paket persetujuan: gambar layar kunci (RAB + Rekap, jendela analisa, kurva S, isi mingguan, menu per peran) + draf flowchart → disetujui/dicoret Rama.
1. RAB: tabel tunggal, ubah di sel, tambah item + jendela analisa, Rekap + PPN, kunci setelah sah (+ RLS).
2. Kurva S rencana: usulan otomatis, grid klik, edit angka, status & revisi oleh pengawas (+ perubahan data).
3. Pengawas: Harian/Mingguan, Isi mingguan, "Sekolah saya".
4. Menu per peran, tombol "+", keterangan form, pengaman isian di halaman yang tersisa.
5. Simulasi + flowchart final.

Tiap tahap: tes → commit → push `main` (deploy otomatis Cloudflare Pages) → dicoba tim.

## 8. Diserahkan ke builder

Bentuk tabel jadwal per minggu & versi, nama komponen, susunan file di modul, detail algoritma usulan jadwal (boleh mengikuti Rumpaka), urutan kolom di layar HP (kartu per item seperti Rumpaka), teks keterangan tiap form.

## 9. Masih perlu dikonfirmasi Rama (lewat paket persetujuan)

- Tafsiran no. 6 ("habisa" = "gabisa").
- Isi menu bawah per peran (5.1) dan fungsi tombol "+" pengawas.
- PPN default mati.
- Kurva S rencana punya pengesahan sendiri (setelah RAB sah).
