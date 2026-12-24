// Tutup buku & kelengkapan satu bulan sebelum dicetak (murni).
import { kaitanTransaksi } from './bukti-core'
import { bukuKas, type Pajak, type Trx } from './keuangan-core'
import { pemakaiNomor } from './kuitansi-core'

export const akhirBulan = (b: string) => { const [y, m] = b.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) }

export interface TutupBuku { bulan: string; ditutup_oleh: string | null; ditutup_pada: string }

/** Hari terakhir yang terkunci (akhir bulan terakhir yang ditutup), atau null. */
export function ditutupSampai(tutup: Pick<TutupBuku, 'bulan'>[]): string | null {
  const b = tutup.map((t) => t.bulan.slice(0, 7)).sort().pop()
  return b ? akhirBulan(b) : null
}
export const terkunci = (tanggal: string, sampai: string | null) => !!sampai && tanggal <= sampai

export interface DataBulan {
  transaksi: Trx[]; pajak: Pajak[]
  bayarUpah: { transaksi_id: string; dari: string; sampai: string }[]
  transport: { id: string; tanggal: string; transaksi_id?: string | null }[]
  nota: { transaksi_id: string | null }[]
  hariKerja: { tanggal: string }[]
}
export interface Cek { kunci: string; label: string; beres: boolean; jumlah: number; transaksi: string[] }

/** Daftar periksa buku satu bulan. `transaksi` = id yang perlu dibereskan. */
export function periksaBulan(d: DataBulan, bulan: string): Cek[] {
  const dalam = (t: string) => t.startsWith(bulan)
  const akhir = akhirBulan(bulan)
  const keluar = d.transaksi.filter((t) => t.jenis === 'keluar' && dalam(t.tanggal))
  const k = kaitanTransaksi(d)
  const ada = (kunci: string, label: string, ids: string[], jumlah = ids.length): Cek => ({ kunci, label, beres: jumlah === 0, jumlah, transaksi: ids })
  const pilih = (f: (t: Trx) => boolean) => keluar.filter(f).map((t) => t.id)
  const per = new Map(d.transaksi.map((t) => [t.id, t]))
  const saldo = (['bank', 'tunai'] as const).filter((b) => bukuKas(d.transaksi, b, `${bulan}-01`, akhir, d.pajak).saldoAkhir < 0)
  return [
    ada('nomor', 'Semua pengeluaran bernomor bukti', pilih((t) => !t.nomor_bukti.trim())),
    ada('dobel', 'Tidak ada nomor bukti dobel', pilih((t) => !!pemakaiNomor(d.transaksi, t.id, t.nomor_bukti))),
    ada('nota', 'Nota atau bukti toko sudah dilampirkan', pilih((t) => !k.upah.has(t.id) && !k.transport.has(t.id) && !k.nota.has(t.id) && t.kategori !== 'upah' && t.kategori !== 'transport')),
    ada('upah', 'Pembayaran upah punya daftar hari kerja', pilih((t) => t.kategori === 'upah' && !k.upah.has(t.id))),
    ada('hari', 'Semua hari kerja sudah dibayar', [], new Set(d.hariKerja.filter((h) => dalam(h.tanggal) && !d.bayarUpah.some((b) => h.tanggal >= b.dari && h.tanggal <= b.sampai)).map((h) => h.tanggal)).size),
    ada('transport', 'Pembayaran transport punya daftar penerima', pilih((t) => t.kategori === 'transport' && !k.transport.has(t.id))),
    ada('transport-kas', 'Semua daftar transport masuk buku kas', [], d.transport.filter((t) => dalam(t.tanggal) && !t.transaksi_id).length),
    ada('pajak', 'Pajak bulan ini sudah disetor', [...new Set(d.pajak.filter((p) => !p.disetor_pada && dalam(per.get(p.transaksi_id)?.tanggal ?? '')).map((p) => p.transaksi_id))]),
    ada('ntpn', 'Setoran pajak punya NTPN', [...new Set(d.pajak.filter((p) => p.disetor_pada && dalam(p.disetor_pada) && !p.ntpn?.trim()).map((p) => p.transaksi_id))]),
    ada('saldo', 'Saldo bank dan kas tunai tidak minus', [], saldo.length),
  ]
}
