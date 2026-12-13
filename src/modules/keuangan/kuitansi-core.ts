// Kuitansi BOSP per transaksi pengeluaran: nomor buku, uraian rekening, kalimat "untuk pembayaran".
import { KODE_REKENING } from './kode-rekening'

const URAIAN = new Map(KODE_REKENING.map(([k, u]) => [k, u]))
const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

export const romawi = (bulan: number) => ROMAWI[bulan - 1] ?? ''

export const uraianRekening = (kode: string) => URAIAN.get(kode.trim()) ?? ''

type TrxNomor = { id: string; tanggal: string; jenis: string; nomor_bukti: string }

/** Nomor bukti bila diisi Admin; bila kosong "BNU <urut pengeluaran>/REVIT/<bulan romawi>/<tahun>" (urut tanggal, lalu id). */
export function nomorBuku(t: TrxNomor, semua: TrxNomor[]): string {
  if (t.nomor_bukti.trim()) return t.nomor_bukti.trim()
  const keluar = semua.filter((x) => x.jenis === 'keluar').sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id.localeCompare(b.id))
  const urut = keluar.findIndex((x) => x.id === t.id) + 1
  const [y, m] = t.tanggal.split('-').map(Number)
  return `BNU ${urut}/REVIT/${romawi(m)}/${y}`
}

export function untukPembayaran(t: { uraian: string; kode_rekening: string }, tahun: number): string {
  const rek = uraianRekening(t.kode_rekening)
  return [rek, t.uraian.trim(), `sumber dana Bantuan Pemerintah Program Revitalisasi Satuan Pendidikan tahun ${tahun}`, 'sesuai nota terlampir']
    .filter(Boolean).join(', ')
}
