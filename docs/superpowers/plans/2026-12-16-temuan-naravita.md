# Temuan Naravita (Handover 15–16 Des 2026) — rencana & ledger

Sumber: `/tmp/handover_naravita/BUG_REPORT_swakelola_naravita_2026121{5_0726,5_1547,6_1635}/BUG_REPORT.md` (+ images).
Templat klien: `/home/claude/dok/Dok-Revitalisasi/CONTOH ADMINISTRASI PELAPORAN REVIT/` (BUKU BANK.xlsx, BUKU MATERIAL.xlsx, ...).
Acuan UI Rumpaka: `/home/claude/rumpaka-supervisor` (GEMINI.md §3).

Keputusan Haidar (16 Des): kerjakan semua berurutan A→B→C→D, "lu atur". Logistik = pilihan gua:
buku material masuk/keluar format BUKU MATERIAL klien + ringkasan sisa stok, jadi menu "Logistik" sendiri.
Cloud backup: ditunda. Eksekusi native, tiap paket: tes → commit → push main (auto-deploy Cloudflare Pages `swakelola-sekolah.pages.dev`, build `npm run build:cloudflare`; Netlify lama masih jalan) → review Opus di akhir paket besar.

## Paket A — cepat
- [ ] A1 Menu per peran (dock + sidebar). Perencana: RAB/analisa/kurva S/kerusakan/RKS/RPD; Pengawas: harian, kontrak (MC0, CCO, backup); Admin: keuangan, PBJ, logistik, kebutuhan material, dokumen sekolah; TL: semua. (0726 BUG-03, BUG-06)
- [ ] A2 "Intip pekerjaan peran lain": saklar di sidebar, tampilkan menu lain dengan label "lihat saja". (0726 BUG-07 sebagian)
- [ ] A3 Kebutuhan material & HOK hanya Admin (+TL). (1635 BUG-01)
- [ ] A4 Galeri keluar dari submenu dock Harian; tetap di sidebar. (0726 BUG-05)
- [ ] A5 Buku Bank format klien: judul "BUKU BANK", "Bulan …", kolom No/Tanggal/Uraian/No. Bukti/Debet-Penerimaan/Kredit-Pengeluaran/Saldo + baris nomor kolom 1–7, baris 1 "Saldo awal", tanpa baris pajak, TTD KS (Mengetahui) / Ketua P2SP / Bendahara P2SP; Excel satu lembar per bulan. (1547 BUG-02)
- [ ] A6 RPD format gambar: A biaya fisik per menu, B biaya administrasi (perencanaan 2,28% / pengawasan 2,75% / pengelolaan 3,10% — perencana isi %), C Mebelair; total & dibulatkan. (1635 BUG-01)
- [ ] A7 Logistik: menu sendiri, format BUKU MATERIAL (NO, TANGGAL, NOMOR URUT BPB, MASUK/Sat, KELUAR/Sat, KETERANGAN per jenis material) + sisa stok. (1547 BUG-01)
- [ ] A8 Pengaturan tim (Anggota tim) selalu tampil untuk TL apa pun modenya. (0726 BUG-08)

## Paket B — port Rumpaka
- [ ] B1 Backup data volume (segmen Jml/P/L/T/Koef, foto, volume kontrak vs realisasi, deviasi), default volume RAB. (1635 BUG-07)
- [ ] B2 Tab CCO ala Rumpaka: tertaut RAB/analisa/harga, volume dari backup, item baru, saklar "Aktifkan volume & bobot CCO", "Samakan semua volume CCO = kontrak awal". (1635 BUG-08)
- [ ] B3 Panel cetak per peran (tab Harian/Mingguan/Bulanan/Akhir/Surat & BA, centang isi bundel). (1635 BUG-05)
- [ ] B4 MC dokumentasi foto 0/25/50/100% (grid 3 per baris, label % per pekerjaan). (1635 BUG-06)
- [ ] B5 Laporan harian ala Rumpaka. (0726 BUG-04)

## Paket C — Perencana
- [ ] C1 RAB berjenjang (judul/sub-judul/item), edit di tempat, analisa "[Kode] - Nama", impor Excel pintar, ekspor Excel lengkap. (0726 BUG-01)
- [ ] C2 Sumber AHSP/HSPK (resmi daerah vs custom) + lencana, custom per daerah. (0726 BUG-02)
- [ ] C3 RKS tertaut item RAB tanpa duplikat; volume RAB tertaut backup. (1635 BUG-01)
- [ ] C4 Kurva S templat klasik (bobot per minggu, rencana & kumulatif, minggu otomatis dari tanggal kontrak). (1635 BUG-01)
- [x] C5 Penilaian kerusakan format PUPR (tahap 1 visual, tahap 2 volume, faktor 0/0,20/0,35/0,50/0,70/0,85/1,00, bobot komponen) + basis data penanda tangan + opsional (rehab saja) + saklar cetak. (1635 BUG-02, BUG-04)
- [x] C6 Dokumen proyek jadi repositori berkas + form foto eksterior (depan/belakang/kanan/kiri). (1635 BUG-03)
- [x] C7 Galeri kategori Mingguan/Eksisting/Akhir, unggah banyak sekaligus, tampilan pulau + "Lihat semua". (0726 BUG-05)

## Paket D — platform
- [x] D1 Simpan otomatis + toast urungkan 2 dtk + penjaga beforeunload. (0726 BUG-08)
- [x] D2 Riwayat perubahan (tampilan) + urungkan. (0726 BUG-07)
- [x] D3 Grafik dashboard interaktif. (0726 BUG-08)
- [x] D4 Popup panduan. (0726 BUG-08)
- [x] D5 Dashboard admin fokus jobdesk admin. (0726 BUG-06)

### Paket D — rincian (17 Des 2026)
Global: tanpa pustaka grafik baru (SVG sendiri, warna token); semua teks Indonesia, tanpa emoji; tes RED→GREEN per tugas.
- D1a `src/layout/Toast.tsx`: `ToastProvider`, `useToast()` → `tampilkan({ teks, aksi?: { label, jalankan } | { label, ke }, durasi? })`; bawaan 2000 ms untuk "Urungkan", jeda saat disorot/difokus, Escape menutup, `role="status"`, maks 3 tumpuk, di atas dock.
- D1b `src/lib/penjaga-keluar.ts`: `usePenjagaKeluar(aktif)`; satu pendengar `beforeunload` aktif selama ada form kotor/penyimpanan tertunda.
- D1c `src/lib/useSimpanOtomatis.ts`: `useSimpanOtomatis({ nilai, valid, simpan, pulihkan, label, jeda=800 })` → `{ status, simpanSekarang }`; simpan otomatis setelah jeda, toast "<label> tersimpan · Urungkan" (2 dtk) yang memulihkan nilai sebelumnya lalu menyimpannya; flush saat unmount; penjaga keluar selama tertunda/galat. Dipasang di Analisis kerusakan, panel RPD, panel tanda tangan; edit sebaris RAB (volume/harga/kelompok) dapat toast Urungkan. Laporan harian tetap tombol kirim (antrean luring) + penjaga keluar selama form berubah.
- D2 `src/modules/riwayat/`: halaman `/proyek/:id/riwayat` (sidebar "Riwayat perubahan"): daftar per hari, saring modul, muat lagi; "Urungkan" hanya untuk aksi ubah di tabel ber-kunci dikenal, cek nilai sekarang = data_baru sebelum menulis data_lama (bila sudah berubah lagi → pesan).
- D3 `src/lib/GrafikBatang.tsx` (batang ber-tooltip, fokus keyboard, batang bisa jadi tautan) + KurvaS interaktif (tooltip minggu, panah kiri/kanan, legenda saklar). Dipakai di dashboard proyek, dashboard admin, daftar proyek (realisasi per proyek → buka proyek).
- D4 `src/layout/panduan.ts`: `LANGKAH_BERIKUT` (rab-disahkan, harian-tersimpan, foto-eksisting, transaksi-tersimpan, backup-realisasi) + `usePanduan()` → toast bertautan 6 dtk; saklar "Tampilkan panduan" di sidebar (localStorage `rs-panduan`, bawaan nyala).
- D5 `src/modules/dashboard/DashboardAdmin.tsx`: untuk pengguna yang di proyek itu hanya Admin (bukan TL/pengawas/perencana): kartu dana masuk/keluar/saldo/kelengkapan, grafik arus kas per bulan & pengeluaran per kategori, transaksi terakhir, "Perlu perhatian" admin (pajak belum disetor, transaksi keluar tanpa nomor bukti); Kurva S & riwayat harian disembunyikan (muncul lewat "Intip").

## Ledger
- A1–A4, A8: menuDock(id, {teamLeader, jabatan, intip}) di nav-core; Kebutuhan & Logistik pindah ke tab Keuangan (admin); Galeri hanya di sidebar; saklar intip (src/layout/intip.ts, localStorage rs-intip); "Anggota tim" → "Pengaturan tim".
- A5: bukuBank (tanpa baris pajak) + TabelBukuBank + bukuBankKeExcel (lembar per bulan) + tombol "Buku bank semua bulan (Excel)".
- A6: susunRpd (perencanaan-core), tabel rpd_pengaturan & rpd_menu (migrasi 20261225000001, sudah diterapkan), HalamanCetakRpd baru + PanelRpd; versi lama → /cetak/rpd-mingguan.
- A7: modul src/modules/logistik (HalamanLogistik, logistik-core, excel-logistik), kolom material_mutasi.nomor_bpb (migrasi 20261225000002, diterapkan; demo diberi nomor), tab Material di Keuangan dihapus.
- Ruling: Buku bank tanpa baris pungutan/setoran pajak (templat klien tidak memuatnya; pajak tetap di BKU & buku pajak) — biaya bila salah: saldo bank antara pungut dan setor terlihat lebih rendah.
- Ruling: RPD mebelair = isian nominal per menu + menu kategori perabot otomatis masuk C — biaya bila salah: perabot RAB tercatat di C bukan A.
- B1: backup_segmen + simpan_backup (migrasi 20261225000003), HalamanBackup (/proyek/:id/backup, tab Kontrak). Realisasi = Σ segmen, tanpa segmen = volume kontrak.
- B2: FormCco jadi tabel semua item RAB (backup-core: statusCco, ringkasCcoTabel), "Ambil volume dari backup data", "Samakan semua … = kontrak awal", pekerjaan baru, label CCO/Addendum & peringatan >10%.
- Ruling: saklar "Aktifkan volume & bobot CCO" = persetujuan TL (CCO disetujui langsung dipakai dashboard/kurva S/laporan) — biaya bila salah: tidak bisa mematikan CCO disetujui tanpa CCO baru.
- Ruling: harga satuan item kontrak di CCO tidak bisa diubah (harga kontrak tetap); item baru bebas — biaya bila salah: klien minta ubah harga item lama.
- B3: rute-cetak.tsx (RUTE_DOKUMEN), HalamanBundel (/cetak/bundel?d=…, KonteksBundel di HalamanA4, reset UNSAFE_RouteContext), cetak-core (tab per peran), HalamanLaporan jadi panel cetak per peran + pratinjau langsung.
- B4: tahap foto 'dua_lima' (25%) (migrasi 20261225000004), GridFotoMc (3 kolom) di kemajuan 50/akhir 100/MC0.
- B5: HalamanHarian: saklar Harian/Mingguan (rs-harian-mode-<id>), dua kolom (form | riwayat + kelengkapan), salin ke hari ini, DaftarMinggu.
- Migrasi 0003 backup_data, 0004 foto_25, 0005 perbaikan_review_ab diterapkan 17 Des (Haidar "Gas"); demo Bantarjati diberi 6 segmen realisasi.
- Review Opus A+B (7be10d8): Critical 0, Important 5.
- Final: fixed I1 angka keypad HP (src/lib/angka-ketik bacaAngka di CCO/Logistik/Backup/RPD + galat per field) — tes HalamanCco/Logistik/Backup/RPD RED→GREEN.
- Final: fixed I2 bundel lanskap (data-orientasi + @page lanskap) — HalamanBundel.test RED→GREEN.
- Final: fixed I3 Mingguan pakai volume kontrak CCO — HalamanHarian.test RED→GREEN.
- Final: fixed I4 Backup: isian dikunci saat simpan + buang draf hanya yang terkirim.
- Final: I5 migrasi 0003/0004/0005 menunggu persetujuan Haidar sebelum push.
- Final: fixed minor CCO pembulatan per sisi (nilaiCco & nilaiAkhirPerMenu), 10% kumulatif vs kontrak awal, jaga_pencatat insert (migrasi 0005), advisory lock + batas 500 segmen di simpan_backup, RPD error fallback & panel disembunyikan di bundel, satu btn-primary di RPD, foto harian pakai tanggal lokal, grid foto status memuat, format angka Excel logistik, urutan mutasi material per hari (kolom dibuat_pada).
- Final: minor (deferred): pola tab di panel Cetak belum lengkap (tabpanel/arrow keys).
- Final: minor (deferred): saklar intip tak terjangkau saat sidebar dilipat; "lihat saja" di tab dock hanya lewat title.
- Final: minor (deferred): No. BPB tidak bisa dikosongkan & tidak dicek unik; awalan teks mereset saran ke 1.
- Final: minor (deferred): usulan CCO yang item RAB-nya terhapus muncul sebagai pekerjaan baru dengan semula 0.
- Final: minor (deferred): saldoMaterial tak terpakai; posisi FAB dock tak persis tengah untuk 3–4 tab.
- Final: Ruling: A8 "Pengaturan tim" tetap hanya untuk TL; mode demo Perencana/Pengawas/Admin memang bukan TL — biaya bila salah: tester mengira menu hilang.
- C1: rab_item.kelompok (migrasi 0006 + impor_rab bawa kelompok), kelompok-core (tebak kelompok dari uraian, susunHierarki), RAB berjenjang di HalamanRab & cetak, edit di tempat (ganti analisa, harga lumpsum, atur kelompok), label "[Kode] - Nama" + lencana Resmi/Custom, cetak RAB = rekap + RAB + analisa terpakai + backup volume rencana, Excel lengkap (Rekap/RAB/Analisa tertaut/Kurva S/HSPK/Database AHSP), impor pintar (impor-pintar.ts).
- C2: PilihAhsp saring Resmi daerah/Custom (+jumlah), lencana sumber per baris RAB, panel "Analisa" (baca) + tautan "Ubah di Pustaka AHSP", lencana pustaka "Resmi".
- Ruling: "custom AHSPK per daerah tersinkron antar perencana" = pustaka Custom satu per kantor (dipakai bersama semua perencana) + harga dasar per daerah/tahun yang sudah ada; tidak dibuat pustaka custom per daerah — biaya bila salah: perlu tabel/kolom daerah di pustaka custom.
- C3: susunRks per kelompok RAB dengan lingkup = uraian RAB tanpa duplikat; backup rencana → volume RAB (simpan_backup migrasi 0007, hanya saat draf); HalamanBackup jenis="rencana" di /proyek/:id/rab/backup.
- C4: jadwal-klasik.ts + JadwalKlasik (grid + kurva SVG), cetak kurva-s?templat=klasik, entri di tab Perencanaan.

- C5: done (local). Ruling: Tahap 1 = teks pengamatan visual (ada/tidaknya kerusakan & dampak keselamatan) persis kolom formulir PUPR klien, bukan pilihan tingkat; tanpa volume tahap 2 dipakai % rusak manual — biaya kalau salah: perlu tambah pilihan tingkat di tahap 1.
- C5: Ruling: tingkat 1–7 mengikuti formulir klien (Tidak rusak 0 · Sangat ringan 0,20 · Ringan 0,35 · Sedang 0,50 · Berat 0,70 · Sangat berat 0,85 · Tidak sesuai/tidak ada 1,00) — biaya kalau salah: label saja.
- C5: Ruling: volume per tingkat melebihi volume total ditolak saat simpan (formulir Excel hanya menandai "Volume lebih") — biaya kalau salah: surveyor yang sengaja mencatat volume lebih harus menyesuaikan volume total.
- C5: Ruling: kolom Sistem (Struktur/Arsitektur/Utilitas) diturunkan dari nama komponen, tidak diisi manual — biaya kalau salah: komponen bernama tak lazim masuk Arsitektur.
- C5: Ruling: halaman kerusakan hanya menampilkan ruang rehabilitasi (+ ruang lain yang sudah terisi); identitas bangunan (NUP, luas, lantai, koordinat) disimpan di kolom baru `kerusakan.identitas`; basis data penanda tangan per kantor (`penanda_tangan`) + susunan per dokumen (`ttd_dokumen`, sementara hanya 'kerusakan') — biaya kalau salah: dokumen lain belum memakai susunan TTD ini.
- C6: done (local). Ruling: "Dokumen proyek" di sidebar kini halaman repositori `/proyek/:id/dokumen` (tabel `berkas_proyek` + bucket privat `dokumen`, maks 20 MB/berkas, 6 folder); semua anggota proyek boleh unggah & lihat, ubah/hapus oleh pengunggah atau TL; panel Cetak tetap di dock "Cetak" — biaya kalau salah: pembatasan unggah per jabatan perlu policy baru.
- C6: Ruling: foto eksterior (tampak depan/belakang/kanan/kiri) dipilih dari foto galeri (tabel `foto_eksterior`, satu per sisi, Pengawas/TL), bukan unggahan terpisah; dicetak ukuran penuh di Laporan pendahuluan bagian "Dokumentasi kondisi eksisting (0%)" — biaya kalau salah: perlu tombol unggah langsung di slot.
- C7: done (local). Ruling: kategori diturunkan dari tahap (Eksisting = 0%, Mingguan = 25%/progres/50%, Akhir = 100%), tanpa kolom baru; pilihan kategori di form unggah mengisi tahap untuk semua foto dalam satu kiriman — biaya kalau salah: foto 25%/50% muncul di pulau Mingguan, bukan pulau sendiri.

## Review Opus paket C (76e04e8..f2335c7): 0 Critical
- Final C: fixed impor pintar kehilangan data diam-diam (baris bervolume kosong tapi bersatuan/berharga jadi sub-judul; "Rehabilitasi bangunan" dikira bangun baru) — impor-pintar.test "review: baris bernomor…", "review: kategori menu…", "review: ringkasan impor…" RED→GREEN, suite 474/474
- Final C: fixed volume RAB tidak terikat backup rencana (bisa diketik beda dari backup) — HalamanRab.test "review: volume item yang punya backup rencana…" RED→GREEN, suite 474/474
- Final C: fixed berkas bucket dokumen proyek terhapus tak terlihat/terhapus & tak tersapu — tests/db/dokumen-proyek "review: proyek dihapus…", "review: dokumen_yatim…" + KartuStorage.test "review: penyapu harian…" RED→GREEN, DB 157/157
- Final C: fixed (re-grade Minor→Important: berkas Excel minta diperbaiki saat dibuka) rumus Analisa E0:E… untuk AHSP tanpa komponen — excel-io.test "review: AHSP tanpa komponen…" RED→GREEN
- Final C: fixed (re-grade Minor→Important: pengguna lapangan pakai iPhone) Unduh dokumen diblokir Safari — HalamanDokumenProyek.test "review: Unduh tidak memakai jendela baru…" RED→GREEN
- Final C: Ruling: urutan deploy = migrasi 0007–0009 dulu, baru push frontend — kerusakan & dokumen proyek gagal bila terbalik — biaya kalau salah: simpan kerusakan gagal sampai migrasi masuk.
- Final: minor (deferred): RKS bab "Pekerjaan sanitasi dan air bersih" tidak cocok JENIS_PEKERJAAN "Pekerjaan sanitasi" → hanya poin umum.
- Final: minor (deferred): mematikan "Isi tahap 2" menyembunyikan isian tetapi volume tahap 2 tetap dihitung (tidak bisa kembali ke % manual tanpa mengosongkan).
- Final: minor (deferred): penanda_tangan bisa diubah/dihapus anggota kantor mana pun (UI belum menyediakan ubah/hapus); batasi ke pembuat/TL.
- Final: minor (deferred): galat atur foto eksterior tampil di belakang dialog; "Lepas" yang ditolak RLS diam.
- Final: minor (deferred): urutan analisa (analisaTerpakai) mengurut urutan item lintas menu, bukan menu lalu item.
- Final: minor (deferred): Ekspor Excel lengkap bisa jalan sebelum jadwal termuat (lembar Kurva S kosong); cetak RAB tidak menunggu useAhsp (kode analisa bisa kosong).
- Final C (cek live): fixed tanggal unggah dokumen memakai tanggal UTC (unggahan 02.30 WIB tercatat kemarin) — HalamanDokumenProyek.test "tanggal unggah memakai zona waktu perangkat…" RED→GREEN, suite 475/475
- D1: done. Ruling: simpan otomatis + Urungkan dipasang di form yang simpannya berupa upsert utuh (Analisis kerusakan, panel RPD, panel tanda tangan) dan edit sebaris RAB (volume/harga/kelompok); Laporan harian tetap tombol "Simpan laporan" (pengiriman dengan antrean luring) tetapi dijaga dari muat ulang/tutup tab selama berubah — biaya kalau salah: form lain (transaksi, CCO, PBJ) masih tombol simpan biasa.
- D1: Ruling: navigasi di dalam aplikasi tidak dicegat (BrowserRouter tidak mendukung useBlocker); sebagai gantinya perubahan tertunda disimpan saat komponen ditinggalkan — biaya kalau salah: isian tidak sah yang belum tersimpan hilang saat pindah halaman tanpa peringatan.
- D4: done. Ruling: "popup panduan" = toast bertautan 6 dtk setelah 5 aksi kunci (RAB disahkan → jadwal; laporan harian → galeri; foto eksisting → foto eksterior; pengeluaran baru → cetak kuitansi; backup realisasi → CCO), bisa dimatikan di sidebar — biaya kalau salah: aksi lain belum punya panduan.
- D2: done. Ruling: Urungkan di riwayat hanya untuk aksi "ubah" di 15 tabel ber-kunci jelas dan hanya bila nilai sekarang masih sama dengan hasil perubahan itu (mencegah menimpa perubahan lebih baru); "tambah"/"hapus" tidak bisa diurungkan dari riwayat (riwayat tambah tidak menyimpan isi baris) — biaya kalau salah: baris terhapus harus diisi ulang manual.
- D2: Ruling: cloud backup tetap ditunda (jawaban Haidar "Tunda dulu").
- D3: done. Ruling: grafik interaktif dibuat sendiri (SVG + token, tanpa pustaka) — Kurva S (sorot/panah per minggu, legenda), GrafikBatang (rincian saat sorot/fokus, panah, legenda, kolom bisa tautan) di daftar proyek (rencana vs realisasi per proyek → buka proyek) dan dashboard proyek (progres per menu) — biaya kalau salah: jenis grafik lain (pai, area) perlu dibuat sendiri.
- D5: done. Ruling: dashboard admin dipakai bila di proyek itu pengguna hanya Admin (bukan TL/pengawas/perencana); isi: dana masuk/keluar/saldo, dokumen administrasi (4 nomor dokumen sekolah), arus kas per bulan, pengeluaran per kategori, perlu perhatian (dana masuk belum ada, saldo minus, pajak belum disetor, pengeluaran tanpa nomor bukti), transaksi terakhir; Kurva S & riwayat harian hanya lewat Intip (saklar Ringkasan admin/proyek) — biaya kalau salah: daftar proyek (portofolio) masih sama untuk semua peran.
- Final D (cek live): fixed riwayat menampilkan "diubah → diubah" untuk isian objek dan baris ubah kosong (hanya kolom sistem) — riwayat-core.test "isi objek ditampilkan ringkas…", "perubahan yang hanya menyentuh kolom sistem…" RED→GREEN

## Review Opus paket D (37744bd..78483f9): 0 Critical, 6 Important
- Final D: fixed I1 isian dikembalikan ke nilai tersimpan selagi menyimpan → layar ≠ database (useSimpanOtomatis menyimpan ulang setelah selesai) — useSimpanOtomatis.test "review: mengetik kembali…" RED→GREEN
- Final D: fixed I2 Urungkan Analisis kerusakan tidak mengubah angka yang tampil (isian defaultValue dipasang ulang) — HalamanKerusakan.test "review: Urungkan mengembalikan angka…" RED→GREEN
- Final D: fixed I3 laporan harian hilang bila ditinggalkan lewat menu aplikasi (draf di HP + "Buang draf") — HalamanHarian.test "review: form laporan yang ditinggalkan…" RED→GREEN
- Final D: fixed I4 urungkan transaksi dari riwayat membuat buku pajak tidak cocok (transaksi dikeluarkan dari daftar urungkan) — riwayat-core.test "review: transaksi tidak bisa diurungkan…" RED→GREEN
- Final D: fixed I5 Urungkan setelah form ditinggalkan, simpan-saat-ditinggalkan berbarengan, galat saat ditinggalkan diam — useSimpanOtomatis.test 3 tes "review:" RED→GREEN
- Final D: fixed I6 urungkan logo_path ke berkas terhapus (kolom *_path tidak pernah dipulihkan) — riwayat-core.test (sama dengan I4) RED→GREEN; suite 527/527
- Final: minor (deferred): galat lama di kartu kerusakan/panel RPD tetap tampil setelah simpan otomatis berhasil.
- Final: minor (deferred): Urungkan sebaris RAB menulis ulang seluruh baris lama, bukan hanya kolom yang berubah.
- Final: minor (deferred): riwayat — "001" dianggap sama dengan "1"; urungkan sebagian tukar urutan; cek & tulis tidak atomik; tombol Urungkan tampil untuk yang tak berhak; invalidateQueries() tanpa saringan; urungkanRiwayat belum dites.
- Final: minor (deferred): toast — Urungkan sulit dicapai keyboard dalam 2 dtk, fokus kembali ke body, setiap jeda ketik mengumumkan toast.
- Final: minor (deferred): saldo kas dashboard admin = masuk − keluar (berbeda dari saldo BKU sebesar pajak belum disetor); dashboard proyek sempat tampil sebelum jabatan termuat.
- Final: minor (deferred): teks panduan "terunggah/tersimpan" juga saat masih antre di HP; KurvaS role="img" padahal interaktif, status & legenda ikut tercetak bila dashboard dicetak langsung.
