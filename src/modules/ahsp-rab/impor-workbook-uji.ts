// Data uji workbook RAB tim: baris disalin dari posisi kolom file asli (RAB - RUANGAN - PAUD KENANGA.xlsx).
import type { SheetMentah } from './impor-workbook'

/** Baris dari pasangan [kolom, nilai] (kolom 0 = A). */
export const b = (...isi: [number, unknown][]) => { const r: unknown[] = []; for (const [k, v] of isi) r[k] = v; return Array.from(r, (x) => x ?? null) }

export const BAHAN: SheetMentah = { nama: 'Bahan', rows: [
  b([0, 'STANDAR HARGA UPAH']),
  b([0, 'NO'], [1, 'URAIAN'], [4, 'HARGA UPAH'], [8, 'TKDN']),
  b([0, 1], [1, 'Mandor'], [4, 0], [8, 1]),
  b([0, 8], [1, 'Tukang'], [4, 180000]),
  b([0, 19], [1, 'Pekerja'], [4, 160000]),
  b([0, 'STANDAR HARGA SEWA ALAT']),
  b([0, 'NO'], [1, 'NAMA ALAT'], [2, 'SPESIFIKASI'], [3, 'SATUAN'], [4, 'HARGA']),
  b([0, 4], [1, 'Stamper'], [3, 'Hari'], [4, 108000]),
  b([0, 'STANDAR HARGA SATUAN BAHAN / MATERIAL']),
  b([0, 'NO'], [1, 'BAHAN / MATERIAL'], [2, 'SPESIFIKASI BAHAN / MATERIAL'], [3, 'SATUAN'], [4, 'HARGA']),
  b([1, 'AGREGAT KASAR, BAHAN PEREKAT & BAHAN JADINYA']),
  b([0, 12], [1, 'Pasir Urug'], [3, 'm3'], [4, 440000]),
  b([0, 14], [1, 'Tanah Urug Pilihan'], [3, 'm3'], [4, 382500]),
  b([1, 'MATERIAL SEMEN']),
  b([0, 1], [1, 'Semen PC'], [2, '50 kg'], [3, 'zak'], [4, 75000]),
  b([1, 'Aplus Plamir Skim Coat']),
] }

const blok = (nama: string, satuan: string, kode: string, isi: unknown[][], op: number, g: number) => [
  b([1, 'Jenis Pekerjaan'], [8, ':'], [9, nama]),
  b([1, 'Satuan'], [8, ':'], [9, satuan]),
  b([1, 'Kode'], [8, ':'], [9, kode]),
  b([1, 'NO'], [2, 'URAIAN'], [9, 'KODE'], [10, 'SATUAN'], [11, 'KOEFISIEN'], [12, 'HARGA SATUAN'], [13, 'JUMLAH HARGA']),
  ...isi,
  b([1, 'D'], [2, 'JUMLAH (A+B+C)']),
  b([1, 'E'], [2, 'OVERHEAD & PROFIT'], [11, op]),
  b([1, 'F'], [2, 'JUMLAH HARGA PEKERJAAN (D+E)']),
  b([1, 'G'], [2, 'DIBULATKAN'], [13, g]),
  b(),
]
export const ANALISA: SheetMentah = { nama: 'Analisa Harga', rows: [
  b([1, 'REKAPITULASI HARGA']),
  b([1, 1], [2, 'A.2.3.1.11'], [5, 'Urugan Pasir '], [12, 576000], [13, 'M3']),
  ...blok('Urugan Pasir ', '1 M3', 'A.2.3.1.11', [
    b([1, 'A'], [2, 'TENAGA']),
    b([2, 'Pekerja'], [9, 'L.01'], [10, 'OH'], [11, 0.3], [12, 160000], [13, 48000]),
    b([2, 'Mandor'], [9, 'L.04'], [10, 'OH'], [11, 0.01], [12, 0], [13, 0]),
    b([11, 'Jumlah Tenaga'], [13, 48000]),
    b([1, 'B'], [2, 'BAHAN']),
    b([2, 'Pasir Urug'], [11, 1.2], [12, 440000], [13, 528000]),
    b([11, 'Jumlah Bahan'], [13, 528000]),
    b([1, 'C'], [2, 'PERALATAN']),
    b([11, 'Jumlah Alat'], [13, 0]),
  ], 0, 576000),
  ...blok('Perataan & Pemadatan Tanah dengan Stemper', '1 M2', 'A.2.3.1.10.Hit', [
    b([1, 'A'], [2, 'TENAGA']),
    b([2, 'Pekerja'], [9, 'L.01'], [10, 'OH'], [11, 0.04], [12, 160000]),
    b([2, 'Pekerja'], [9, 'L.01'], [10, 'OH'], [11, 0.06], [12, 160000]),
    b([2, 'Mandor'], [9, 'L.04'], [10, 'OH'], [11, 0.05], [12, 0]),
    b([2, 'Tukang batu'], [10, 'OH'], [11, 0], [12, 180000]),
    b([1, 'B'], [2, 'BAHAN']),
    b([1, 'C'], [2, 'PERALATAN']),
    b([2, 'Stamper'], [10, 'Hari'], [11, 0.486], [12, 108000], [13, 52488]),
  ], 0.1, 75337),
  ...blok('Lumpsum kosong', '1 Ls', 'X.9', [b([1, 'A'], [2, 'TENAGA'])], 0, 0),
] }

const judulRab = (judul: string) => [
  b([1, 'NO'], [2, 'URAIAN PEKERJAAN']),
  b([1, 'I'], [2, 'PEKERJAAN PERSIAPAN']),
  b([1, 'RENCANA ANGGARAN BIAYA (RAB)']),
  b([1, judul]),
  b([1, 'NAMA PAUD'], [4, ':'], [5, 'KB KENANGA']),
  b([1, 'KAB/KOTA'], [4, ':'], [5, 'KABUPATEN BOGOR']),
  b([1, 'TAHUN ANGGARAN'], [4, ':'], [5, 2026]),
  b([15, 'HARGA SATUAN']),
  b([1, 'NO'], [2, 'KODE'], [3, 'URAIAN PEKERJAAN'], [13, 'SATUAN'], [14, 'VOLUME'], [16, 'JUMLAH HARGA'], [17, 'TKDN']),
]
export const REHAB: SheetMentah = { nama: 'REHAB KELAS (1)', rows: [
  ...judulRab('REHABILITAS RUANG KELAS 3 RUANG'),
  b([1, 'I'], [3, 'PEKERJAAN PERSIAPAN']),
  b([1, 1], [2, 'LS.1.1.1'], [3, 'Biaya Pembuatan Papan Proyek'], [13, 'Ls'], [14, 1], [15, 450000], [16, 450000]),
  b([1, 5], [2, 'A.2.2.1.4'], [3, 'Pengukuran & Pemasangan Bouwplank'], [13, 'Ls'], [14, 1], [15, 1500000], [16, 1500000]),
  b([1, 6], [2, 'LS.1.1.5'], [3, 'Biaya K3'], [13, 'Ls'], [14, 1], [15, 1500000], [16, 0]),
  b([16, 1950000]),
  b([1, 'III'], [3, 'PEKERJAAN BETON']),
  b([1, 1], [3, 'Pondasi Batu Kali']),
  b([2, 'A.2.3.1.11'], [3, 'Urugan Pasir '], [13, 'M3'], [14, 1.057], [15, 576000], [16, 608832]),
  b([2, 'A.2.3.1.10.Hit'], [3, 'Perataan & Pemadatan Tanah dengan Stemper'], [13, 'M2'], [14, 10], [15, 99999], [16, 999990]),
  b([16, 1608822]),
  b([1, 'JUMLAH TOTAL'], [16, 3558822]),
  b([1, 'DIBULATKAN'], [16, 3558800]),
] }
export const MEBEL: SheetMentah = { nama: 'MEBELER KELAS', rows: [
  ...judulRab('MEBELER RUANG KELAS'),
  b([1, 'I.'], [3, 'PEKERJAAN MEBELER']),
  b([1, 1], [3, 'Kursi Siswa'], [13, 'bh'], [14, 30], [15, 510700], [16, 15321000]),
  b([1, 'JUMLAH TOTAL'], [16, 15321000]),
] }
export const BQ: SheetMentah = { nama: 'BQ R.KELAS', rows: [
  ...judulRab('PEKERJAAN'),
  b([1, 1], [2, 'LS.1.1.1'], [3, 'Biaya Pembuatan Papan Proyek'], [13, 'Ls'], [14, 1]),
] }
export const JADWAL: SheetMentah = { nama: 'JP KELAS', rows: [b([1, 'NO'], [2, 'URAIAN PEKERJAAN'], [6, 'SATUAN'], [7, 'VOLUME'], [8, '%'])] }
export const RECAP: SheetMentah = { nama: 'RECAP', rows: [b([1, 'I'], [2, 'REHABILITAS RUANG KELAS 3 RUANG'])], rumus: [[null, null, "='REHAB KELAS (1)'!B3"]] }

export const SEMUA = [JADWAL, RECAP, REHAB, BQ, MEBEL, ANALISA, BAHAN]

