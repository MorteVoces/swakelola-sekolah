// Logika murni jendela "Tambah analisa baru": kode usulan dan hitung harga satuan A + B + C.
import type { JenisSumberDaya } from '../../lib/db-types'
import { dariRupiah, kali, keRupiah, parseDesKetik } from './desimal'

/** Kode berikutnya untuk awalan tertentu, mis. KST-0004 setelah KST-0003 (4 digit, abaikan kode lain). */
export function kodeBerikut(awalan: string, kodeAda: string[]): string {
  const pola = new RegExp(`^${awalan}-(\\d+)$`, 'i')
  const terbesar = Math.max(0, ...kodeAda.map((k) => Number(pola.exec(k.trim())?.[1] ?? 0)))
  return `${awalan}-${String(terbesar + 1).padStart(4, '0')}`
}

export const kodeCustomBerikut = (kodeAda: string[]) => kodeBerikut('KST', kodeAda)

/** Jumlah per bagian: A tenaga kerja (upah), B bahan, C peralatan (alat); tiap baris = round(koefisien × harga). */
export function hitungAnalisa(baris: { jenis: JenisSumberDaya; koefisien: string; harga: bigint | null }[]): {
  A: bigint; B: bigint; C: bigint; D: bigint; lengkap: boolean
} {
  const jml = { upah: 0n, bahan: 0n, alat: 0n }
  let lengkap = true
  for (const b of baris) {
    if (b.harga === null) { lengkap = false; continue }
    const k = parseDesKetik(b.koefisien)
    if (k === null || k < 0n) continue
    jml[b.jenis] += keRupiah(kali(k, dariRupiah(b.harga)))
  }
  return { A: jml.upah, B: jml.bahan, C: jml.alat, D: jml.upah + jml.bahan + jml.alat, lengkap }
}
