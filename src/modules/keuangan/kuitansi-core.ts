// Kuitansi BOSP per transaksi pengeluaran: nomor buku, uraian rekening, kalimat "untuk pembayaran".
import { KODE_REKENING } from './kode-rekening'

const URAIAN = new Map(KODE_REKENING.map(([k, u]) => [k, u]))
const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

export const romawi = (bulan: number) => ROMAWI[bulan - 1] ?? ''

export const uraianRekening = (kode: string) => URAIAN.get(kode.trim()) ?? ''

type TrxNomor = { id: string; tanggal: string; jenis: string; nomor_bukti: string; dibuat_pada?: string }

const formatBnu = (urut: number, tanggal: string) => { const [y, m] = tanggal.split('-').map(Number); return `BNU ${urut}/REVIT/${romawi(m)}/${y}` }

/** Nomor bukti tersimpan; untuk transaksi lama tanpa nomor: "BNU <urut input pengeluaran>/REVIT/<bulan romawi>/<tahun>". */
export function nomorBuku(t: TrxNomor, semua: TrxNomor[]): string {
  if (t.nomor_bukti.trim()) return t.nomor_bukti.trim()
  const keluar = semua.filter((x) => x.jenis === 'keluar')
    .sort((a, b) => (a.dibuat_pada ?? '').localeCompare(b.dibuat_pada ?? '') || a.tanggal.localeCompare(b.tanggal) || a.id.localeCompare(b.id))
  return formatBnu(keluar.findIndex((x) => x.id === t.id) + 1, t.tanggal)
}

/** Nomor untuk pengeluaran baru (disimpan bersama transaksi supaya kuitansi cetak ulang tetap sama).
 *  Di atas BNU terbesar yang tersimpan dan di atas nomor hitungan transaksi lama tanpa nomor (1..jumlah pengeluaran). */
export function nomorBukuBaru(semua: TrxNomor[], tanggal: string): string {
  const keluar = semua.filter((x) => x.jenis === 'keluar')
  const maks = keluar.reduce((m, x) => Math.max(m, Number(/^BNU (\d+)\//.exec(x.nomor_bukti.trim())?.[1] ?? 0)), 0)
  return formatBnu(Math.max(maks, keluar.length) + 1, tanggal)
}

export function untukPembayaran(t: { uraian: string; kode_rekening: string }, tahun: number): string {
  const rek = uraianRekening(t.kode_rekening)
  return [rek, t.uraian.trim(), `sumber dana Bantuan Pemerintah Program Revitalisasi Satuan Pendidikan tahun ${tahun}`, 'sesuai nota terlampir']
    .filter(Boolean).join(', ')
}
