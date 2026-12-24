// Kuitansi BOSP per transaksi pengeluaran: nomor buku, uraian rekening, kalimat "untuk pembayaran".
import { KODE_REKENING } from './kode-rekening'

const URAIAN = new Map(KODE_REKENING.map(([k, u]) => [k, u]))
const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

export const romawi = (bulan: number) => ROMAWI[bulan - 1] ?? ''

export const uraianRekening = (kode: string) => URAIAN.get(kode.trim()) ?? ''

type TrxNomor = { id: string; tanggal: string; jenis: string; nomor_bukti: string; dibuat_pada?: string }

const formatBnu = (urut: number, tanggal: string) => { const [y, m] = tanggal.split('-').map(Number); return `BNU ${urut}/REVIT/${romawi(m)}/${y}` }

const nomorBnu = (nomor: string) => Number(/^BNU (\d+)\//i.exec(nomor.trim())?.[1] ?? 0)
const keluarUrutInput = <T extends TrxNomor>(semua: T[]) => semua.filter((x) => x.jenis === 'keluar')
  .sort((a, b) => (a.dibuat_pada ?? '').localeCompare(b.dibuat_pada ?? '') || a.tanggal.localeCompare(b.tanggal) || a.id.localeCompare(b.id))

/** Nomor bukti semua pengeluaran: yang tersimpan, atau untuk transaksi lama tanpa nomor "BNU <urut input>/REVIT/<bulan romawi>/<tahun>" yang belum terpakai. */
export function nomorSemua(semua: TrxNomor[]): Map<string, string> {
  const keluar = keluarUrutInput(semua)
  const dipakai = new Set(keluar.map((x) => nomorBnu(x.nomor_bukti)))
  return new Map(keluar.map((x, i) => {
    if (x.nomor_bukti.trim()) return [x.id, x.nomor_bukti.trim()]
    let n = i + 1
    while (dipakai.has(n)) n++
    dipakai.add(n)
    return [x.id, formatBnu(n, x.tanggal)]
  }))
}
export const nomorBuku = (t: TrxNomor, semua: TrxNomor[]): string => t.nomor_bukti.trim() || (nomorSemua(semua).get(t.id) ?? '')

/** Untuk semua dokumen cetak: transaksi lama tanpa nomor memakai nomor yang sama dengan kuitansinya. */
export function denganNomor<T extends TrxNomor>(semua: T[]): T[] {
  const nomor = nomorSemua(semua)
  return semua.map((t) => (t.jenis === 'keluar' ? { ...t, nomor_bukti: nomor.get(t.id)! } : t))
}

/** Nomor untuk pengeluaran baru (disimpan bersama transaksi supaya kuitansi cetak ulang tetap sama): di atas semua BNU yang ada. */
export const nomorBukuBaru = (semua: TrxNomor[], tanggal: string): string =>
  formatBnu([...nomorSemua(semua).values()].reduce((m, x) => Math.max(m, nomorBnu(x)), semua.filter((x) => x.jenis === 'keluar').length) + 1, tanggal)

/** Pengeluaran lain yang sudah memakai nomor ini (besar kecil huruf dan spasi tepi diabaikan). */
export function pemakaiNomor<T extends TrxNomor>(semua: T[], id: string, nomor: string): T | undefined {
  const cari = nomor.trim().toLowerCase()
  return cari ? semua.find((x) => x.jenis === 'keluar' && x.id !== id && x.nomor_bukti.trim().toLowerCase() === cari) : undefined
}

/**
 * Nomor BNU diurutkan ulang menurut tanggal transaksi, sekaligus mengisi yang kosong. Transaksi sampai `ditutup` dan nomor
 * yang diketik sendiri (bukan BNU) tidak disentuh. Hasilnya hanya baris yang berubah.
 */
export function urutkanNomor(semua: TrxNomor[], ditutup: string | null): { id: string; nomor: string }[] {
  const terkini = nomorSemua(semua)
  const bisa = (t: TrxNomor) => (!ditutup || t.tanggal > ditutup) && (!t.nomor_bukti.trim() || nomorBnu(t.nomor_bukti) > 0)
  const keluar = keluarUrutInput(semua)
  let n = keluar.filter((t) => !bisa(t)).reduce((m, t) => Math.max(m, nomorBnu(terkini.get(t.id)!)), 0)
  return keluar.filter(bisa).sort((a, b) => a.tanggal.localeCompare(b.tanggal))
    .map((t) => ({ id: t.id, nomor: formatBnu(++n, t.tanggal), lama: t.nomor_bukti.trim() }))
    .filter((x) => x.nomor !== x.lama).map(({ id, nomor }) => ({ id, nomor }))
}

export function untukPembayaran(t: { uraian: string; kode_rekening: string; kategori?: string }, tahun: number): string {
  const rek = uraianRekening(t.kode_rekening)
  return [rek, t.uraian.trim(), `sumber dana Bantuan Pemerintah Program Revitalisasi Satuan Pendidikan tahun ${tahun}`, t.kategori === 'upah' ? 'sesuai daftar upah terlampir' : t.kategori === 'transport' ? 'sesuai daftar penerima terlampir' : 'sesuai nota terlampir']
    .filter(Boolean).join(', ')
}
