// Logika murni jendela analisa: kode usulan dan hitung format A–F (A tenaga, B material, C alat, D, E O&P, F).
import type { JenisSumberDaya } from '../../lib/db-types'
import { dariRupiah, kali, keRupiah, parseDes, parseDesKetik } from './desimal'

/** Kode berikutnya untuk awalan tertentu, mis. KST-0004 setelah KST-0003 (4 digit, abaikan kode lain). */
export function kodeBerikut(awalan: string, kodeAda: string[]): string {
  const pola = new RegExp(`^${awalan}-(\\d+)$`, 'i')
  const terbesar = Math.max(0, ...kodeAda.map((k) => Number(pola.exec(k.trim())?.[1] ?? 0)))
  return `${awalan}-${String(terbesar + 1).padStart(4, '0')}`
}

export const kodeCustomBerikut = (kodeAda: string[]) => kodeBerikut('KST', kodeAda)

/**
 * Jumlah per bagian: A tenaga kerja (upah), B material, C peralatan (alat); tiap baris = round(koefisien × harga).
 * D = A + B + C, E = round(D × overhead + profit %), F = D + E.
 */
export function hitungAnalisa(baris: { jenis: JenisSumberDaya; koefisien: string; harga: bigint | null }[], overheadPersen = 0): {
  A: bigint; B: bigint; C: bigint; D: bigint; E: bigint; F: bigint; lengkap: boolean
} {
  const jml = { upah: 0n, bahan: 0n, alat: 0n }
  let lengkap = true
  for (const b of baris) {
    if (b.harga === null) { lengkap = false; continue }
    const k = parseDesKetik(b.koefisien)
    if (k === null || k < 0n) continue
    jml[b.jenis] += keRupiah(kali(k, dariRupiah(b.harga)))
  }
  const D = jml.upah + jml.bahan + jml.alat
  const E = keRupiah(kali(dariRupiah(D), (parseDes(overheadPersen) ?? 0n) / 100n))
  return { A: jml.upah, B: jml.bahan, C: jml.alat, D, E, F: D + E, lengkap }
}
