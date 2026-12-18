# Finalisasi Perencana & Pengawas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Alur perencana (RAB satu tabel, tambah item + analisa baru, rekap/PPN, kurva S rencana) dan pengawas (harian/mingguan, sekolah saya) siap pakai, dengan menu per peran, keterangan form, pengaman isian, kunci setelah sah, dan simulasi + flowchart final.

**Architecture:** React + Supabase yang ada. Logika murni di `*-core.ts` (dites Vitest), hak & kunci ditegakkan Postgres (RLS/trigger/RPC, dites `tests/db/`). Halaman lama ditulis ulang di tempat (`HalamanRab`, `HalamanJadwal`, `HalamanHarian`), halaman baru `HalamanIsiMingguan`. Gambar acuan: artifact Design "Rancangan layar perencana & pengawas" (https://claude.ai/artifact/SFcbmcsHBgQjuy7qhQ7bqz).

**Tech Stack:** TypeScript strict, React 19, react-router 7 (BrowserRouter), TanStack Query 5, supabase-js, Tailwind 3 + `components.css`, Vitest + Testing Library + jsdom, PGlite/Postgres untuk tes DB.

**Spec:** `docs/superpowers/specs/2026-12-18-finalisasi-perencana-pengawas-design.md` (menimpa `2026-12-10-revit-sekolah-design.md` untuk bagian yang disebut).

## Global Constraints

- Warna hanya lewat token `src/styles/tokens.css`; tanpa hex di luar file itu; tanpa emoji di UI.
- Pakai kelas `components.css` (`.btn`, `.btn-primary`, `.card`, `.badge`, `.input`, `.label`, …); maksimal 1 `.btn-primary` per area; tiap kontrol punya hover, focus-visible, disabled.
- Ikon SVG 14–16px stroke 1.75 (lucide-react), tombol ikon wajib `aria-label`; angka pakai `.num`; input ≥16px di HP; input angka pakai `inputMode`.
- Judul Sentence case; label form selalu terlihat; galat di bawah field.
- Uang bigint rupiah; volume/koefisien numeric (`Des` di `desimal.ts`).
- Nama/NIP pejabat tidak ditulis di kode.
- Hak & kunci ditegakkan RLS + dites di `tests/db/`.
- Sebelum commit: `npm run typecheck && npm test` (unit: `timeout 300 npx vitest run --exclude 'tests/db/**'`; DB: `PG_URL="postgres://postgres@/postgres?host=/tmp/pg16&port=5444" npx vitest run tests/db`).
- Commit `git -c user.name=Haidar -c user.email=haidar@local commit` + trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` dan `Claude-Session: https://claude.ai/code/session_01XkwA2AKLsTPkPiA5mPRWVD`; push `main` per tahap (deploy otomatis Cloudflare Pages `swakelola-sekolah.pages.dev`); migrasi baru dijalankan ke Supabase `syzdrsawkfdwhgerhijg` lewat `apply_migration` sebelum push yang memakainya.
- Teks keterangan form: "Digunakan untuk: …" kalimat biasa, Sentence case.
- Keputusan 4 poin konfirmasi (Haidar, 18 Des: "Gas aja dulu jadiin semua"): setelah sah perencana tidak bisa ubah RAB/kurva S (perubahan lewat CCO & revisi jadwal pengawas, disetujui TL); isi menu per peran seperti gambar 8; PPN default mati; kurva S punya pengesahan sendiri setelah RAB sah.

## Review Focus

1. Isi mingguan disimpan dua kali atau setelah ada isian harian di minggu yang sama: volume tidak boleh dobel; item yang diubah diganti, item lain di hari itu tetap (Task 10 `susunKirimMingguan` tes "simpan ulang tidak menggandakan").
2. Pengawas tanpa sinyal saat menyimpan seminggu: semua tanggal masuk antrean, tidak ada tanggal yang hilang diam-diam (Task 11 tes "simpan saat offline").
3. Ubah di sel: Esc, angka "1.234,5", "abc", negatif, keluar sel tanpa mengubah — tidak pernah menyimpan nilai salah atau mengosongkan sel (Task 3 tes).
4. Item RAB baru (setelah jadwal ada) tanpa jadwal, dan "Susun ulang otomatis" di atas jadwal yang sudah diatur manual: item tanpa jadwal ditandai, susun ulang minta konfirmasi (Task 8/9 tes).
5. Pengguna dengan dua jabatan, Team Leader, dan mode intip: menu bawah gabungan tanpa dobel, tombol + hanya bila punya jabatan pengawas (Task 14 tes).

---

## Tahap 1 · RAB

### Task 1: PPN di pengaturan RAB (DB)

**Files:**
- Create: `supabase/migrations/20261226000001_rab_ppn.sql`
- Modify: `src/lib/db-types.ts` (`RabPengaturan` + `ppn_aktif: boolean; ppn_persen: number | string`)
- Test: `tests/db/rab-ppn.test.ts`

**Interfaces:**
- Produces: kolom `rab_pengaturan.ppn_aktif boolean not null default false`, `rab_pengaturan.ppn_persen numeric(5,2) not null default 11 check (ppn_persen between 0 and 100)`; `simpanPpn(proyekId: string, aktif: boolean, persen: string): Promise<void>` di `src/modules/ahsp-rab/api-rab.ts`.

- [ ] **Step 1: Tes gagal** — `tests/db/rab-ppn.test.ts`: (a) perencana proyek mengubah `ppn_aktif=true, ppn_persen=11` saat RAB draf → tersimpan; (b) setelah `sahkan_rab` → update yang sama mengembalikan 0 baris; (c) pengawas proyek tidak bisa mengubah (0 baris).
- [ ] **Step 2:** Jalankan `PG_URL=… npx vitest run tests/db/rab-ppn.test.ts` → FAIL (kolom tidak ada).
- [ ] **Step 3:** Migrasi menambah dua kolom; kebijakan tulis `rab_pengaturan` yang ada (boleh_ubah_rab) sudah menutup (b) dan (c) — periksa, tambahkan bila belum.
- [ ] **Step 4:** Tes lulus; tambah `simpanPpn` (update `rab_pengaturan` where proyek_id, `wajibBaris`).
- [ ] **Step 5:** Commit `feat(rab): pengaturan PPN di rekap`.

### Task 2: Inti tabel & rekap RAB

**Files:**
- Create: `src/modules/ahsp-rab/rab-tabel-core.ts`, `src/modules/ahsp-rab/rab-tabel-core.test.ts`

**Interfaces:**
- Consumes: `susunHierarki` (kelompok-core), `HasilRab` (ahsp-core), `romawi`, `terbilang`.
- Produces:
  - `hurufMenu(i: number): string` — 0→"A", 25→"Z", 26→"AA".
  - `type BarisTabel = { jenis: 'menu'; id: string; nomor: string; judul: string; jumlah: bigint; bobot: number } | { jenis: 'kelompok'; kunci: string; menuId: string; nomor: string; nama: string; jumlah: bigint } | { jenis: 'item'; id: string; nomor: string; menuId: string; kelompok: string } | { jenis: 'tambah'; menuId: string; kelompok: string }`
  - `susunTabelRab(menu: RabMenu[], item: RabItem[], hasil: HasilRab, bolehUbah: boolean): BarisTabel[]` — urutan: menu, lalu per kelompok: baris kelompok, item-itemnya (nomor 1.. per kelompok), baris `tambah` (hanya bila `bolehUbah`).
  - `judulMenu(m: RabMenu): string` — `"{LABEL_KATEGORI} · {nama} ({jumlah} {satuan kecil})"`, contoh `"Rehabilitasi · Ruang Kelas 1 (1 ruang)"`.
  - `rekapRab(menu: RabMenu[], hasil: HasilRab, ppn: { aktif: boolean; persen: number }): { baris: { nomor: string; judul: string; jumlah: bigint; bobot: number }[]; jumlah: bigint; ppn: bigint; total: bigint; dibulatkan: bigint; terbilang: string }` — PPN = round(jumlah × persen / 100) bila aktif, else 0n; dibulatkan = ke bawah kelipatan 1.000.

- [ ] **Step 1: Tes gagal** — `hurufMenu(0)==='A'`, `hurufMenu(26)==='AA'`; `susunTabelRab` untuk 1 menu, 2 kelompok (Pekerjaan atap 2 item, Pekerjaan plafon 1 item): jenis berurutan `['menu','kelompok','item','item','tambah','kelompok','item','tambah']`, nomor kelompok `['I','II']`, nomor item kelompok II = `'1'`; dengan `bolehUbah=false` tidak ada `tambah`. `rekapRab` dengan total 291746584n dan PPN mati → `{ppn:0n,total:291746584n,dibulatkan:291746000n}`; PPN aktif 11% atas 1_000_000n → ppn 110000n, total 1110000n.
- [ ] **Step 2:** `npx vitest run src/modules/ahsp-rab/rab-tabel-core.test.ts` → FAIL (modul tidak ada).
- [ ] **Step 3:** Implementasi.
- [ ] **Step 4:** Tes lulus.
- [ ] **Step 5:** Commit `feat(rab): inti tabel satu daftar dan rekap`.

### Task 3: Sel angka ubah-langsung

**Files:**
- Create: `src/lib/SelAngka.tsx`, `src/lib/SelAngka.test.tsx`; tambah kelas `.sel-angka` (garis putus-putus, token warna) di `src/styles/components.css`.

**Interfaces:**
- Produces: `SelAngka(p: { nilai: string; label: string; mode?: 'desimal' | 'rupiah'; nonaktif?: boolean; onSimpan: (teks: string) => Promise<boolean> }): JSX.Element` — tampil `<button class="sel-angka num" aria-label={label}>{nilai}</button>`; klik → `<input>` berisi nilai, teks terseleksi, `inputMode` sesuai mode; Enter/blur → bila teks beda dan terbaca (`parseDesKetik` ≥0 / `parseRupiah` ≥0) panggil `onSimpan`, else kembali ke tombol; tidak terbaca → kembali + `<p class="field-error">Angka tidak terbaca, perubahan dibatalkan</p>` di bawahnya; Esc → kembali tanpa simpan; selama `onSimpan` berjalan input `disabled`; `onSimpan` false → tetap tampil input dengan teks ketikan.

- [ ] **Step 1: Tes gagal** (Testing Library, user-event): (a) klik → input bernilai "70"; ketik "72,5" + Enter → `onSimpan('72,5')` sekali; (b) Esc → tidak memanggil, tombol kembali "70"; (c) "abc" + Enter → tidak memanggil, galat tampil; (d) "-3" → tidak memanggil; (e) klik lalu blur tanpa ubah → tidak memanggil; (f) mode rupiah "1.500.000" diterima; (g) `nonaktif` → teks biasa tanpa tombol.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi.
- [ ] **Step 4:** Lulus.
- [ ] **Step 5:** Commit `feat: sel angka ubah langsung`.

### Task 4: Halaman RAB satu tabel + pita kunci

**Files:**
- Modify: `src/modules/ahsp-rab/HalamanRab.tsx` (tulis ulang bagian `IsiRab`; komponen tabel dipindah ke file baru)
- Create: `src/modules/ahsp-rab/TabelRab.tsx`, `src/modules/ahsp-rab/PitaKunci.tsx`
- Test: `src/modules/ahsp-rab/HalamanRab.test.tsx` (sesuaikan tes lama + tambah)

**Interfaces:**
- Consumes: Task 2 `susunTabelRab`, `judulMenu`; Task 3 `SelAngka`; `simpanItem`, `pindahUrutan`, `hapusItem`, `sahkanRab`, `bukaKembaliRab` (api-rab).
- Produces: `TabelRab(p: { data: DataRab; hasil: HasilRab; bolehUbah: boolean; dariBackup: Set<string>; sumber: (a: AhspLengkap) => 'resmi'|'custom'; ahsp: AhspLengkap[]; jalankan: (f: () => Promise<void>) => Promise<boolean>; onTambah: (t: { menuId: string; kelompok: string }) => void })`; `PitaKunci(p: { jenis: 'rab' | 'jadwal'; teamLeader: boolean; onBukaKunci?: () => void; keCco: string })`.

Isi halaman (urutan): judul `RAB · {nama_sekolah}` + badge Draf/Disahkan + daerah harga (tombol "Ubah" tetap) + Total RAB di kanan; tab `RAB | Rekap + PPN` (`role="tablist"`, tab aktif di `?tab=rekap`); `PitaKunci` saat disahkan; keterangan "Digunakan untuk: menyusun daftar pekerjaan, volume, dan harga. Klik angka bergaris putus-putus untuk mengubah langsung. Enter = simpan, Esc = batal."; satu `<table>`; di bawah: "Tambah menu", status simpan, "Sahkan RAB" (satu-satunya primary). Hapus tombol Kebutuhan material, Backup volume, Cetak RAB, Ekspor Excel lengkap, Kembali ke proyek, dan kotak centang "Atur kelompok pekerjaan".
Kolom: No, Uraian pekerjaan (+ badge Lumpsum/AHSP resmi/AHSP custom + tombol Analisa yang membuka `PanelAnalisa` di baris bawahnya), Sat, Volume (`SelAngka` desimal; dari backup → tautan "backup"), Harga satuan (`SelAngka` rupiah hanya lumpsum; analisa = teks), Jumlah, Bobot, Aksi (naik, turun, ubah → panel sebaris: uraian, kelompok, ganti analisa; hapus → `window.confirm('Hapus "{uraian}" dari RAB?')`). Simpan sel memakai `simpanSebaris` (toast + Urungkan) yang ada. RAB kosong: kartu "Mulai RAB" berisi `FormMenu` langsung (bukan tabel kosong). Pita kunci RAB: teks persis "RAB terkunci karena sudah disahkan" / "Perubahan volume atau item hanya lewat CCO oleh pengawas. Kurva S rencana ikut terkunci; perubahan jadwal lewat revisi jadwal oleh pengawas. Mendesak? Minta izin Team Leader untuk membuka kunci." + tautan "Lihat CCO"; TL melihat tombol "Buka kunci".

- [ ] **Step 1: Tes gagal** di `HalamanRab.test.tsx`: (a) satu `table` berisi baris menu "A" dan kelompok "I"; (b) tidak ada teks "Ekspor Excel lengkap"/"Kembali ke proyek"/"Atur kelompok pekerjaan"; (c) klik volume item → ketik "72,5" Enter → `simpanItem` dipanggil dengan `volume: '72.5'`; (d) RAB disahkan → teks "RAB terkunci karena sudah disahkan" dan tidak ada tombol `Ubah volume …`; (e) TL di RAB disahkan melihat tombol "Buka kunci"; (f) hapus item minta konfirmasi dengan nama item, batal → `hapusItem` tidak dipanggil; (g) RAB kosong → teks "Mulai RAB".
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi; perbarui tes lama yang memakai input volume/hapus tombol header.
- [ ] **Step 4:** `npx vitest run src/modules/ahsp-rab` lulus.
- [ ] **Step 5:** Commit `feat(rab): satu tabel ubah-langsung dan pita kunci`.

### Task 5: Tambah item ala Rumpaka + jendela analisa baru

**Files:**
- Create: `src/modules/ahsp-rab/FormTambahItem.tsx`, `src/modules/ahsp-rab/JendelaAnalisa.tsx`, `src/modules/ahsp-rab/analisa-baru-core.ts` (+ `.test.ts`), `src/modules/ahsp-rab/FormTambahItem.test.tsx`
- Modify: `src/modules/ahsp-rab/PilihAhsp.tsx` (prop `onTambahBaru?: (cari: string) => void`: saat hasil kosong tampil "Belum ada analisa \"{cari}\" di AHSP resmi maupun custom." + tombol "Tambah analisa baru"; saat ada hasil tombol yang sama tetap di bawah daftar), `src/modules/ahsp-rab/api-pustaka.ts` (`simpanAhspCustom`)

**Interfaces:**
- Consumes: `PilihAhsp`, `simpanItem`, `imporSumberDaya`, `simpanAhsp`, `usePustaka` (pustaka `jenis='custom'`), `useSumberDaya`, `useHargaDasar(daerah, tahun)`, `useDialog`/`Dialog` (`src/layout/Dialog.tsx`).
- Produces:
  - `FormTambahItem(p: { proyekId: string; menuId: string; kelompok: string; urutan: number; daerah: string; tahun: number; ahsp: AhspLengkap[]; sumber: …; onSelesai: () => void; onBatal: () => void })`
  - `JendelaAnalisa(p: { uraianAwal: string; daerah: string; tahun: number; onSimpan: (a: AhspLengkap) => void; onTutup: () => void })`
  - `kodeCustomBerikut(kodeAda: string[]): string` — "KST-0001", lanjut angka terbesar + 1 (4 digit).
  - `hitungAnalisa(baris: { jenis: JenisSumberDaya; koefisien: string; harga: bigint | null }[]): { A: bigint; B: bigint; C: bigint; D: bigint; lengkap: boolean }` — jumlah per jenis = round(koef × harga), harga null → `lengkap=false`.
  - `simpanAhspCustom(a: { kode; uraian; satuan; komponen: { sumber_daya_id: string; koefisien: string }[] }, pustakaCustomId: string): Promise<void>` (membungkus `simpanAhsp`).

FormTambahItem (grup berkontras, tiap grup ada "Digunakan untuk"): 1 Pekerjaan (Uraian pekerjaan, Jenis harga: Pakai analisa | Lumpsum), 2 Analisa harga (PilihAhsp dengan saring Semua/AHSP resmi/AHSP custom; pilih → uraian terisi bila kosong) atau Lumpsum (Satuan default "ls", Harga satuan), 3 Volume (boleh kosong = 0; Satuan "ikut analisa"; Kelompok = kelompok baris tempat tombol diklik, disimpan ke `kelompok`). Tombol "Tambah ke RAB" nonaktif sampai uraian + (analisa atau harga lumpsum) terisi; Batal dengan isian terisi → `confirm('Buang isian item ini?')`.
JendelaAnalisa (dialog modal, fokus terkunci, Esc = tutup dengan konfirmasi bila terisi): Kode (usulan `kodeCustomBerikut`), Uraian analisa (awal = uraian item), Satuan; bagian A Tenaga kerja / B Bahan / C Peralatan, tiap baris: cari sumber daya (jenis sesuai bagian) + koefisien, harga dasar & jumlah otomatis; "+ Tambah …" per bagian; bila sumber daya tidak ada: baris "Bahan baru" (nama, satuan, harga dasar) yang disimpan lewat `imporSumberDaya([...], daerah, tahun, pustakaCustomId)` dengan kode `SDK-####` saat Simpan; ringkasan "D = A + B + C · harga satuan" `Rp … / {satuan}`; tombol "Simpan & pakai di RAB" → simpan sumber daya baru, lalu `simpanAhspCustom`, muat ulang `ahsp`, panggil `onSimpan` dengan AHSP baru (dicari lewat kode).

- [ ] **Step 1: Tes gagal** — core: `kodeCustomBerikut(['KST-0003','X-1'])==='KST-0004'`, `kodeCustomBerikut([])==='KST-0001'`; `hitungAnalisa` dengan baris contoh Analisa lisplang (pekerja 0,100×100.000, tukang kayu 0,200×145.000, kepala tukang 0,020×175.000, mandor 0,005×200.000, GRC 0,350×95.000, paku sekrup 0,020×30.090) → `{A:43500n,B:33852n,C:0n,D:77352n,lengkap:true}`. Komponen: cari "lisplang" tanpa hasil → tombol "Tambah analisa baru" tampil; pilih AHSP → `simpanItem` dipanggil dengan `ahsp_id`, `kelompok: 'Pekerjaan atap'`, `volume: '0'` bila kosong; lumpsum harga "750.000" → `harga_manual: 750000`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi; sambungkan ke `TabelRab.onTambah` (form tampil di baris tepat setelah baris `tambah` kelompok itu).
- [ ] **Step 4:** Lulus.
- [ ] **Step 5:** Commit `feat(rab): tambah item ala Rumpaka dan analisa baru di tempat`.

### Task 6: Tab Rekap + PPN, pindah ekspor Excel ke Cetak

**Files:**
- Create: `src/modules/ahsp-rab/TabRekap.tsx`
- Modify: `src/modules/ahsp-rab/HalamanRab.tsx` (tab), `src/modules/pengawasan/HalamanLaporan.tsx` (tombol "Ekspor Excel RAB lengkap" di bagian Perencanaan, memakai `tulisRabXlsx` seperti sebelumnya)
- Test: `src/modules/ahsp-rab/TabRekap.test.tsx`, `src/modules/pengawasan/HalamanLaporan.test.tsx`

**Interfaces:**
- Consumes: Task 1 `simpanPpn`, kolom PPN; Task 2 `rekapRab`.
- Produces: `TabRekap(p: { data: DataRab; hasil: HasilRab; bolehUbah: boolean; jalankan })`.

Tabel No/Uraian/Jumlah (Rp)/Bobot per menu, tfoot Jumlah, PPN ("PPN (tidak dihitung)" bila mati, "PPN {persen}%" bila aktif), Total, Dibulatkan; "Terbilang: …"; kartu "Pengaturan PPN" (saklar "Hitung PPN", tarif %) nonaktif bila RAB disahkan.

- [ ] **Step 1: Tes gagal** — rekap menampilkan baris "A" dan "Dibulatkan"; nyalakan saklar → `simpanPpn(id, true, '11')`; RAB disahkan → saklar `disabled`; HalamanLaporan punya tombol "Ekspor Excel RAB lengkap".
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** Lulus.
- [ ] **Step 5:** Commit `feat(rab): tab rekap dan PPN; ekspor Excel pindah ke Cetak`; jalankan migrasi Task 1 ke Supabase; push `main` (akhir Tahap 1).

## Tahap 2 · Kurva S rencana

### Task 7: Data jadwal per minggu, status & revisi (DB)

**Files:**
- Create: `supabase/migrations/20261226000002_jadwal_minggu.sql`
- Modify: `src/lib/db-types.ts` (`Proyek.status_jadwal`, `JadwalRevisi`), `src/modules/pengawasan/api-pengawasan.ts` (`JadwalItem` + `minggu: number[] | null; porsi: (number|string)[] | null`; `ambilPengawasan` juga memuat `revisi: JadwalRevisi[]`)
- Create: `src/modules/pengawasan/api-jadwal.ts`
- Test: `tests/db/jadwal-minggu.test.ts`

**Interfaces:**
- Produces (DB):
  - `jadwal_item.minggu int[]` (null = berurutan mulai..selesai), `jadwal_item.porsi numeric[]` (null = rata; panjang = panjang `minggu`, jumlah 100); `minggu_mulai/selesai` tetap = min/max (diisi klien).
  - `proyek.status_jadwal text not null default 'draf' check in ('draf','disahkan')`.
  - Tulis `jadwal_item` (insert/update/delete): perencana/TL proyek **dan** `status_jadwal='draf'`.
  - `jadwal_revisi(id uuid pk, proyek_id, nomor int, alasan text not null check (btrim(alasan) <> ''), isi jsonb not null, sebelum jsonb, status text default 'usulan' check in ('usulan','disetujui','ditolak'), dibuat_oleh default auth.uid(), dibuat_pada, diputus_oleh, diputus_pada)`; insert oleh pengawas/TL proyek (status harus 'usulan'); baca semua anggota; update hanya lewat RPC; trigger riwayat.
  - RPC `sahkan_jadwal(p uuid)` — perencana/TL, butuh `status_rab='disahkan'`; `buka_kunci_jadwal(p uuid)` — TL saja; `setujui_revisi_jadwal(r uuid)` — TL saja: simpan jadwal sekarang ke `sebelum`, ganti seluruh `jadwal_item` proyek dengan `isi` (`[{rab_item_id, minggu int[], porsi numeric[]|null}]`), status 'disetujui'; `tolak_revisi_jadwal(r uuid)` — TL saja.
- Produces (TS, `api-jadwal.ts`): `simpanJadwalItem(proyekId: string, j: JadwalBaru): Promise<void>`, `simpanJadwalSemua(proyekId: string, js: JadwalBaru[]): Promise<void>` (upsert + hapus yang tidak ada), `sahkanJadwal(p)`, `bukaKunciJadwal(p)`, `ajukanRevisiJadwal(proyekId, alasan, isi: JadwalBaru[])`, `setujuiRevisiJadwal(id)`, `tolakRevisiJadwal(id)`; `type JadwalBaru = { rab_item_id: string; minggu: number[]; porsi: number[] | null }`.

- [ ] **Step 1: Tes gagal** — (a) perencana menulis jadwal saat draf ok; (b) `sahkan_jadwal` gagal bila RAB masih draf; (c) setelah sah perencana tidak bisa insert/update/delete `jadwal_item`; (d) pengawas tidak bisa menulis `jadwal_item` langsung; (e) pengawas insert `jadwal_revisi` status 'usulan' ok, status 'disetujui' ditolak; (f) TL `setujui_revisi_jadwal` mengganti isi jadwal dan mengisi `sebelum`; pengawas memanggilnya → galat; (g) `buka_kunci_jadwal` oleh perencana → galat, oleh TL → status 'draf'.
- [ ] **Step 2:** FAIL. **Step 3:** Migrasi + api. **Step 4:** Lulus.
- [ ] **Step 5:** Commit `feat(jadwal): bobot per minggu, pengesahan, revisi oleh pengawas`.

### Task 8: Inti kurva S rencana (porsi, usulan, klik minggu)

**Files:**
- Create: `src/modules/pengawasan/jadwal-core.ts`, `jadwal-core.test.ts`
- Modify: `progres-core.ts` (`kurvaRencana` memakai `porsiMingguan`), `jadwal-klasik.ts` (`susunJadwalKlasik` sama), `src/modules/ahsp-rab/excel-io.ts` (sheet kurva S sama), `ringkas.ts` (`mulai/selesai` dari min/max `minggu`)

**Interfaces:**
- Produces:
  - `porsiMingguan(j: { minggu_mulai: number; minggu_selesai: number; minggu?: number[] | null; porsi?: (number|string)[] | null }): Map<number, number>` — pecahan per minggu, jumlah 1.
  - `usulanJadwal(item: { id: string; menuUrutan: number; urutan: number; kelompok: string; kategori: KategoriMenu; bobot: number }[], nMinggu: number): JadwalBaru[]` — algoritma di bawah.
  - `toggleMinggu(j: JadwalBaru, m: number): JadwalBaru | null` — nyala/mati satu minggu, porsi dibagi rata ulang (porsi diset `null`); null bila mematikan minggu terakhir yang tersisa.
  - `terapkanPersen(j: JadwalBaru, persen: Map<number, number>): { jadwal: JadwalBaru } | { galat: string }` — galat "Jumlah persen minggu harus 100%" bila |Σ−100| > 0,01.
  - `itemTanpaJadwal(itemIds: string[], jadwal: { rab_item_id: string }[]): string[]`.

Algoritma `usulanJadwal` (keputusan plan): item kelompok "Pekerjaan persiapan" → minggu 1. Item kategori `perabot` → 2 minggu terakhir. Sisanya diurutkan (indeks kelompok di `JENIS_PEKERJAAN`, lain-lain terakhir; lalu `menuUrutan`, `urutan`); minggu tersedia `W = 2..(nMinggu − (ada perabot ? 2 : 0))`; untuk tiap item hitung bobot kumulatif sebelum (`kb`) dan sesudah (`ka`) dari total `T` item urutan ini; `mulai = 2 + floor(kb/T × |W|)`, `selesai = max(mulai, 1 + ceil(ka/T × |W|))`, dijepit ke W; `minggu = [mulai..selesai]`, `porsi = null`. nMinggu < 3 → semua item minggu 1..nMinggu.

- [ ] **Step 1: Tes gagal** — `porsiMingguan({minggu_mulai:1,minggu_selesai:18,minggu:[1,18],porsi:null})` = {1:0.5,18:0.5}; dengan `porsi:[30,70]` = {1:0.3,18:0.7}; tanpa `minggu` mulai 3 selesai 5 = 1/3 tiap minggu. `kurvaRencana` lama tetap sama untuk jadwal tanpa `minggu` (tes lama lulus). `usulanJadwal`: persiapan → [1]; perabot di 2 minggu terakhir; tiap item non-persiapan berada di 2..nMinggu; kurva kumulatif minggu terakhir = 100. `toggleMinggu` mematikan minggu tunggal → null; menyalakan minggu 9 pada [3,4,5] → [3,4,5,9]. `terapkanPersen` 30+60 → galat.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi + sambungkan ke tiga pemakai lama. **Step 4:** `npx vitest run src/modules` lulus.
- [ ] **Step 5:** Commit `feat(jadwal): bobot per minggu dan usulan otomatis`.

### Task 9: Halaman Kurva S rencana

**Files:**
- Modify: `src/modules/pengawasan/HalamanJadwal.tsx` (tulis ulang), `src/layout/panduan.ts` (label "Atur jadwal" → "Buka kurva S")
- Create: `src/modules/pengawasan/GridJadwal.tsx`
- Test: `src/modules/pengawasan/HalamanJadwal.test.tsx`

**Interfaces:**
- Consumes: Task 7 api-jadwal, Task 8 core, `PitaKunci` (Task 4) dengan `jenis='jadwal'`, `KurvaS`.
- Produces: `GridJadwal(p: { item: ItemProgres[]; menu: RabMenu[]; jadwal: JadwalBaru[]; nMinggu: number; mode: 'klik' | 'angka' | 'baca'; onUbah: (j: JadwalBaru) => void })`.

Isi: judul "Kurva S rencana · {sekolah}" + badge Draf/Disahkan/"Revisi diajukan"; tombol "Susun ulang otomatis" (confirm bila jadwal sudah ada: "Susun ulang akan mengganti jadwal yang sudah diatur. Lanjut?") dan "Sahkan kurva S" (primary; nonaktif + alasan bila RAB belum sah atau ada item tanpa jadwal); pita status "Usulan otomatis …" saat jadwal baru diusulkan; grafik (bisa dilipat); pilihan "Klik minggu | Edit angka %"; keterangan "Digunakan untuk: menentukan minggu kerja tiap item …"; `GridJadwal` (kolom Item pekerjaan, Bobot (%), Mulai, Selesai, M1..Mn; baris menu = ringkasan); tfoot "Rencana kumulatif (%)". Draf: buka pertama tanpa jadwal → usulan otomatis langsung tampil dan tersimpan otomatis (`useSimpanOtomatis`, label "Kurva S rencana"). Disahkan: `PitaKunci jadwal`; pengawas melihat tombol "Ajukan revisi jadwal" → grid jadi bisa diubah di memori + isian "Alasan revisi" → "Kirim ke Team Leader" (`ajukanRevisiJadwal`); TL melihat kartu revisi 'usulan' (nomor, alasan, pengaju) dengan "Setujui" (primary) / "Tolak". Item tanpa jadwal ditandai badge "Belum dijadwalkan".

- [ ] **Step 1: Tes gagal** — (a) proyek tanpa jadwal → `simpanJadwalSemua` dipanggil dengan usulan (debounce, `vi.useFakeTimers`); (b) klik sel M9 item → sel jadi tekan (`aria-pressed=true`) dan simpan; (c) "Susun ulang otomatis" dengan jadwal ada → confirm; batal → tidak menyimpan; (d) jadwal disahkan + perencana → tidak ada tombol sel (`mode baca`) dan pita kunci tampil; (e) pengawas di jadwal sah → "Ajukan revisi jadwal", isi alasan, kirim → `ajukanRevisiJadwal` dipanggil; alasan kosong → galat "Isi alasan revisi"; (f) TL melihat revisi usulan dan "Setujui" memanggil `setujuiRevisiJadwal`; (g) item baru tanpa jadwal → badge "Belum dijadwalkan" dan "Sahkan kurva S" nonaktif.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** Lulus.
- [ ] **Step 5:** Commit `feat(jadwal): halaman kurva S rencana ala Rumpaka`; jalankan migrasi Task 7; push `main` (akhir Tahap 2).

## Tahap 3 · Pengawas

### Task 10: Inti isi mingguan

**Files:**
- Create: `src/modules/pengawasan/mingguan-core.ts`, `mingguan-core.test.ts`

**Interfaces:**
- Consumes: `HarianKirim`, `DataPengawasan`, `rentangMinggu`, `Des` helpers.
- Produces:
  - `tanggalMinggu(tanggalMulai: string, n: number): string[]` (7 tanggal ISO).
  - `bagiVolume(total: string, tanggal: string[]): Map<string, string>` — dibagi rata 4 desimal, sisa pembulatan ke tanggal terakhir, jumlah persis = total; total "0" → kosong.
  - `ringkasItemMinggu(o: { itemId: string; kontrak: number; kegiatan: { rab_item_id: string; volume: number; tanggal: string }[]; tanggalMinggu: string[] }): { sdLalu: number; mingguIni: number; kumulatif: number; sisa: number; persen: number }`.
  - `volumeDariPersen(persen: string, kontrak: number): string` (4 desimal).
  - `susunKirimMingguan(o: { proyekId: string; tanggalMinggu: string[]; tanggalKerja: string[]; ada: Map<string, HarianKirim>; ubahItem: Map<string, string>; cuaca: Map<string, Cuaca | null>; tenaga: Map<string, { jenis: JenisTenaga; jumlah: number }[]>; alat: { nama: string; jumlah: number }[] | null; buatId: () => string }): HarianKirim[]` — untuk tiap tanggal minggu: kegiatan = kegiatan lama tanpa item di `ubahItem` + bagian `bagiVolume` (hanya di tanggal kerja); cuaca (tiga kolom sama) & tenaga dari map bila ada; alat diganti bila `alat !== null` (tanggal kerja saja); catatan/kendala/material lama tetap; tanggal yang tidak berubah sama sekali tidak dikirim.
  - `peringatanLebih(kumulatif: number, kontrak: number): string | null` — "Kumulatif jadi {k}, lebih dari volume kontrak {v}. Periksa angkanya, atau usulkan CCO bila memang bertambah." (angka format id-ID).

- [ ] **Step 1: Tes gagal** — `bagiVolume('18', 5 tgl)` → 3,6 tiap tanggal; `bagiVolume('10', 3 tgl)` jumlah tepat 10 (3,3333+3,3333+3,3334); simpan ulang tidak menggandakan: `ada` sudah berisi item X 3,6 per hari lalu `ubahItem X=18` → tiap tanggal kerja X = 3,6 (bukan 7,2); item Y di laporan lama tetap; tanggal tanpa perubahan tidak ada di hasil; `alat:null` mempertahankan alat lama; `peringatanLebih(60,56)` berisi "lebih dari volume kontrak 56".
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** Lulus.
- [ ] **Step 5:** Commit `feat(harian): inti isi mingguan`.

### Task 11: Halaman Isi mingguan

**Files:**
- Create: `src/modules/pengawasan/HalamanIsiMingguan.tsx`, `HalamanIsiMingguan.test.tsx`
- Modify: `src/App.tsx` (rute `/proyek/:id/harian/minggu/:n`), `src/layout/nav-core.ts` (`tabAktif` menganggapnya tab laporan)

**Interfaces:**
- Consumes: Task 10; `usePengawasan`, `useRab`, `useProyek`, `useKeuangan`/material logistik (`material_mutasi` masuk di tanggal minggu itu), `simpanHarian`, `FormUnggah` (foto), `usePenjagaKeluar`, `useToast`, `Dialog`.
- Produces: halaman; kunci draf `rs-draf-mingguan:{proyekId}:{n}`.

Kepala: kembali (ke `/proyek/:id/harian?mode=mingguan`), "Isi mingguan", nama sekolah, ‹ "Minggu ke-n · rencana x%" ›; tab Progres | Tenaga & cuaca | Alat & bahan | Foto. Progres: keterangan "Digunakan untuk: mencatat pekerjaan minggu ini. Kumulatif, sisa, dan kurva S dihitung sendiri."; chip hari kerja (default: hari yang sudah punya laporan, atau Sen–Jum untuk minggu baru); "Dijadwalkan minggu ini (n)" (item yang porsi jadwalnya ada di minggu n), lalu tombol "Item lain (n)" yang membuka sisanya per menu; item 100% disembunyikan; kartu item: centang, isian "Volume minggu ini" + saklar satuan/% , statistik Kontrak · s/d lalu · Kumulatif · Sisa, peringatan `peringatanLebih`. Tenaga & cuaca: per tanggal kerja satu baris cuaca (Cerah/Berawan/Hujan/Hujan lebat, satu ketuk) + jumlah per jenis tenaga (awal = hari kerja sebelumnya). Alat & bahan: chip alat (dari laporan terakhir) + tambah; "Bahan masuk minggu ini (dari Logistik)" hanya-baca. Foto: `FormUnggah` dengan tanggal pilihan dari tanggal kerja. Bar bawah: status ("Belum disimpan · draf aman di HP" / "Tersimpan") + "Simpan minggu ke-n" (primary, nonaktif saat menyimpan). Simpan: `susunKirimMingguan` → `simpanHarian` tiap laporan berurutan; hasil 'antre' dihitung → toast "Minggu ke-n tersimpan" atau "Minggu ke-n disimpan di HP, dikirim saat ada sinyal ({k} hari)"; galat → pesan, draf tetap. Pindah minggu dengan ubahan → dialog "Simpan & pindah" / "Pindah tanpa simpan" / "Batal".

- [ ] **Step 1: Tes gagal** — (a) isi volume 18 untuk item terjadwal + Simpan → `simpanHarian` dipanggil 5× (Sen–Jum) dengan kegiatan 3,6; (b) simpan saat offline (`simpanHarian` → 'antre') → toast berisi "dikirim saat ada sinyal (5 hari)" dan draf dihapus; (c) ketik lalu klik › → dialog tiga pilihan; "Batal" tetap di minggu yang sama; (d) muat ulang halaman dengan draf → isian kembali + pesan "Draf yang belum terkirim dipulihkan."; (e) kumulatif > kontrak → peringatan tampil, simpan tetap bisa; (f) mode % "50" pada kontrak 56 → kirim 28.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** Lulus.
- [ ] **Step 5:** Commit `feat(harian): halaman isi mingguan`.

### Task 12: Laporan Harian | Mingguan, material dari logistik

**Files:**
- Modify: `src/modules/pengawasan/HalamanHarian.tsx` (saklar Harian/Mingguan diingat `rs-mode-laporan:{id}`, juga dibaca dari `?mode=`; baris daftar minggu → tautan ke Isi mingguan "Isi" / "Lihat"; bagian "Material masuk" pada form jadi hanya-baca "Bahan masuk hari ini (dari Logistik)" + material lama tetap dikirim apa adanya), `src/modules/dokumen/CetakPengawasan.tsx` (material laporan harian = material lama + `material_mutasi` masuk tanggal itu)
- Test: `HalamanHarian.test.tsx`, `FormHarian.test.tsx`, `src/modules/dokumen/CetakPengawasan.test.tsx` (buat bila belum ada)

- [ ] **Step 1: Tes gagal** — pilih Mingguan, render ulang → tetap Mingguan; daftar minggu punya tautan `/proyek/p1/harian/minggu/3`; form harian tidak punya input "Nama material" dan menampilkan bahan logistik tanggal itu; kirim form mempertahankan `material` lama; cetak harian memuat baris logistik.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** Lulus.
- [ ] **Step 5:** Commit `feat(harian): saklar harian/mingguan dan bahan dari logistik`.

### Task 13: Sekolah saya (pengawas)

**Files:**
- Modify: `src/modules/pengawasan/harian-core.ts` (+ `statusMingguIni`), `src/modules/dashboard/RingkasanProyek.tsx` (data ringkasan memuat `tanggalHarian: string[]`), `src/modules/proyek/DaftarProyek.tsx`
- Create: `src/modules/proyek/SekolahSaya.tsx`, `SekolahSaya.test.tsx`
- Test: `harian-core.test.ts`

**Interfaces:**
- Produces: `statusMingguIni(o: { tanggalMulai: string | null; durasiHari: number | null; hariIni: string; tanggalLaporan: string[] }): { minggu: number; nMinggu: number; sudahDiisi: boolean } | null` (null bila tanggal mulai kosong atau belum mulai); `usePenugasanSaya(): Map<string, Jabatan[]>` (proyek → jabatan pengguna) di `src/modules/tim/useJabatan.ts`.

DaftarProyek: bila pengguna bukan TL dan punya jabatan pengawas di ≥1 proyek → tampil "Sekolah saya" di atas (keterangan "Digunakan untuk: memilih sekolah yang mau dilaporkan. Yang belum diisi minggu ini selalu di atas."): kartu per proyek pengawasan, belum diisi dulu; isi: nama, "Minggu ke-n dari N", badge Belum diisi/Sudah diisi, Rencana/Realisasi/Deviasi, tombol "Isi minggu ke-n" (`/proyek/:id/harian/minggu/:n`; satu primary: kartu pertama yang belum diisi), lainnya tombol biasa.

- [ ] **Step 1: Tes gagal** — `statusMingguIni` (mulai 2027-01-04, hari ini 2027-02-15 → minggu 7; ada laporan 2027-02-16 → sudahDiisi true); SekolahSaya mengurutkan belum diisi di atas dan tautan ke minggu yang benar; TL tidak melihat bagian ini.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** Lulus.
- [ ] **Step 5:** Commit `feat(pengawas): sekolah saya`; push `main` (akhir Tahap 3).

## Tahap 4 · Menu per peran, keterangan form, pengaman

### Task 14: Menu bawah per peran

**Files:**
- Modify: `src/layout/nav-core.ts`, `src/layout/nav-core.test.ts`, `src/layout/Dock.tsx`, `src/App.tsx` (rute `/proyek/:id/analisa` dan `/proyek/:id/analisa/:pustakaId` → `HalamanPustaka`), `src/modules/ahsp-rab/HalamanPustaka.tsx` (tautan pustaka relatif terhadap dasar rute: `/proyek/:id/analisa` atau `/pustaka`)

**Interfaces:**
- Produces:
  - `type TabDock = 'dashboard' | 'rab' | 'analisa' | 'kurva' | 'laporan' | 'kontrak' | 'keuangan' | 'pbj' | 'logistik' | 'cetak'`
  - `menuDock(id: string, o?: PeranMenu): ItemDock[]` — aturan: tanpa `o` atau TL atau >1 jabatan → **susunan gabungan** (Dashboard · RAB [RAB, Analisa, Kurva S, Analisis kerusakan, Backup volume rencana] · Laporan [Harian / Mingguan, Galeri foto] · Kontrak [MC 0%, Backup volume, Addendum / CCO, Revisi jadwal → `/jadwal`] · Keuangan [Transaksi & buku, PBJ, Logistik, Kebutuhan material & HOK, Cetak buku & kuitansi] · Cetak), hanya grup yang dimiliki (+ lihat saja bila intip). Satu jabatan saja → **susunan peran**: perencana `Dashboard · RAB [RAB, Analisis kerusakan, Backup volume rencana] · Analisa · Kurva S · Cetak`; pengawas `Dashboard · Laporan [Harian / Mingguan, Galeri foto] · Kontrak [MC 0%, Backup volume, Addendum / CCO, Revisi jadwal] · Cetak`; admin `Dashboard · Keuangan [Transaksi & buku, Kebutuhan material & HOK, Cetak buku & kuitansi] · PBJ · Logistik · Cetak`.
  - `tabAktif(path: string): TabDock | null` (rute → tab halus: `/analisa` → analisa, `/jadwal` → kurva, `/harian*`, `/galeri` → laporan, `/pbj` → pbj, `/logistik` → logistik, sisanya seperti sekarang) dan `tabDockAktif(item: ItemDock, aktif: TabDock | null): boolean` (grup aktif bila salah satu sub-rutenya cocok).
  - `aksiCepat(o, id): { label: string; ke: string }[] | null` — hanya bila `o.jabatan` memuat pengawas: `[{ label: 'Isi laporan minggu ini', ke: '/proyek/{id}/harian/minggu/{n}' }, { label: 'Isi harian hari ini', ke: '/proyek/{id}/harian?isi=hari-ini' }, { label: 'Unggah foto', ke: '/proyek/{id}/galeri?unggah=1' }]` (n = minggu berjalan, parameter `mingguSekarang: number | null`; null → tanpa item pertama); selain itu `null` (tanpa tombol +).
- Dock: tombol + membuka panel tiga pilihan (pola disclosure yang sama dengan submenu).

- [ ] **Step 1: Tes gagal** (nav-core): perencana-saja → label `['Dashboard','RAB','Analisa','Kurva S','Cetak']` dan `aksiCepat` null; pengawas-saja → `['Dashboard','Laporan','Kontrak','Cetak']` + 3 aksi; admin-saja → `['Dashboard','Keuangan','PBJ','Logistik','Cetak']`; TL → 6 grup tanpa aksi; perencana+pengawas → susunan gabungan tanpa label ganda + aksi ada; intip pada pengawas → grup Keuangan lihat saja; `tabAktif('/proyek/x/harian/minggu/3')==='laporan'`, `tabAktif('/proyek/x/analisa')==='analisa'`. Dock: tombol + membuka tiga tautan; perencana tidak punya tombol +.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi (ikon lucide per tab). **Step 4:** `npx vitest run src/layout` lulus.
- [ ] **Step 5:** Commit `feat(nav): menu bawah per peran`.

### Task 15: Keterangan form & pengaman isian

**Files:**
- Create: `src/layout/GrupForm.tsx` (`GrupForm(p: { judul: string; kegunaan: string; nada?: 'biasa' | 'utama' | 'peringatan'; children })` → `<section class="grup-form">` dengan pita judul berkontras + `<p class="form-ket">Digunakan untuk: {kegunaan}</p>`), `GrupForm.test.tsx`; kelas `.grup-form`, `.grup-form-kepala`, `.form-ket` di `components.css` (token saja).
- Modify (pakai `GrupForm`/`form-ket` + pengaman): `HalamanKerusakan.tsx`, `HalamanMc0.tsx`, `cco/HalamanCco.tsx`, `cco/HalamanBackup.tsx`, `pengawasan/FormUnggah.tsx`, `HalamanPustaka.tsx` (FormAhsp), `HalamanHarian.tsx` (FormHarian grup: Tanggal & cuaca · Tenaga kerja · Kegiatan & volume · Bahan & alat · Catatan).

Pengaman per halaman yang disentuh: hapus baris bernilai → `confirm` dengan nama; tombol simpan `disabled` + teks "Menyimpan…" selama proses; simpan/hapus → toast dengan Urungkan bila datanya bisa dipulihkan (pola `simpanSebaris`); form panjang punya `usePenjagaKeluar`.

- [ ] **Step 1: Tes gagal** — `GrupForm` merender judul + "Digunakan untuk: …"; FormHarian punya 5 grup berjudul; HalamanCco hapus item minta konfirmasi; tombol simpan MC0 nonaktif selama menyimpan.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** `npx vitest run src` lulus.
- [ ] **Step 5:** Commit `feat(ui): keterangan form dan pengaman isian`; push `main` (akhir Tahap 4).

## Tahap 5 · Simulasi & flowchart

### Task 16: Simulasi alur + flowchart final

**Files:**
- Create: `tests/web/simulasi-perencana.test.tsx`, `tests/web/simulasi-pengawas.test.tsx` (Testing Library, api dimock dengan penyimpanan memori bersama antar langkah), `tests/db/simulasi-peran.test.ts`, `docs/simulasi-2026-12-18.md`

- [ ] **Step 1:** Tes skenario (gagal dulu bila ada langkah rusak): perencana — proyek kosong → Mulai RAB (menu) → tambah item analisa → analisa baru dari jendela → volume via sel → rekap → sahkan → kurva S usulan → klik minggu → sahkan; pengawas — sekolah saya → isi mingguan (volume, cuaca, tenaga, foto) → simpan → realisasi naik → ajukan revisi jadwal → TL setujui; salah langkah: Esc di sel, pindah halaman dengan draf, klik ganda simpan (simpanHarian sekali per tanggal), angka kumulatif lebih → peringatan. DB: perencana gagal ubah RAB/jadwal setelah sah; pengawas gagal tulis jadwal langsung; CCO disetujui TL.
- [ ] **Step 2:** Perbaiki yang gagal (tiap perbaikan RED→GREEN di tugas terkait).
- [ ] **Step 3:** Seluruh suite + typecheck + build lulus; push; cek situs live (bundel baru, halaman RAB/Kurva S/Isi mingguan termuat) dengan peramban bawaan.
- [ ] **Step 4:** `docs/simulasi-2026-12-18.md`: langkah, temuan, perbaikan. Perbarui whiteboard "Siapa pegang data apa" (https://claude.ai/artifact/BjnkziUwcHK1tPzLvFDVAW): ganti kata "draf" di deskripsi dengan hasil simulasi, tambahkan jalur revisi jadwal yang sebenarnya, hapus pertanyaan yang sudah diputus.
- [ ] **Step 5:** Commit `docs: hasil simulasi perencana & pengawas`; push.
