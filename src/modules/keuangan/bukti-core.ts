// Aturan bukti pengeluaran, dikumpulkan di sini supaya gampang diganti saat format bakunya turun.
// Setiap pengeluaran punya SATU bukti bayar resmi: kuitansi yang dibayar Bendahara. Nota asli dari toko dilampirkan sebagai berkas,
// dan SPK hanya surat perjanjian untuk nilai di atas Rp50 juta, bukan bukti bayar.
import { jenisBukti, type Trx } from './keuangan-core'

export const BUKTI_RESMI = {
  judul: 'KUITANSI BOSP',
  /** "Sudah terima dari" dan kolom "Lunas dibayar". */
  pembayar: (sekolah: string) => `Bendahara ${sekolah}`,
}
export const butuhSpk = (nominal: number) => jenisBukti(nominal) === 'spk'

/** Transaksi yang nominalnya dihitung dari daftar upah/transport. */
export interface Kaitan { upah: ReadonlySet<string>; transport: ReadonlySet<string>; nota: ReadonlySet<string> }
export const kaitanTransaksi = (d: { bayarUpah: { transaksi_id: string }[]; transport: { transaksi_id?: string | null }[]; nota: { transaksi_id: string | null }[] }): Kaitan => ({
  upah: new Set(d.bayarUpah.map((x) => x.transaksi_id)),
  transport: new Set(d.transport.flatMap((x) => (x.transaksi_id ? [x.transaksi_id] : []))),
  nota: new Set(d.nota.flatMap((x) => (x.transaksi_id ? [x.transaksi_id] : []))),
})

/** Isi kolom "Bukti" di LPJ: kuitansi beserta lampiran yang benar-benar ada. */
export function sebutBukti(t: Pick<Trx, 'id' | 'nominal'>, k: Kaitan): string {
  return ['Kuitansi', k.upah.has(t.id) && 'daftar upah', k.transport.has(t.id) && 'daftar transport', k.nota.has(t.id) && 'nota', butuhSpk(t.nominal) && 'SPK'].filter(Boolean).join(', ')
}
