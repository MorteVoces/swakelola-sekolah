// Material dan Upah: pengelompokan sumber daya per kategori dan kode usulan per jenis (murni).
import type { JenisSumberDaya, SumberDaya } from '../../lib/db-types'

export const LABEL_JENIS_SD: Record<JenisSumberDaya, string> = { upah: 'Upah', bahan: 'Material', alat: 'Alat' }
const KATEGORI_BAWAAN: Record<JenisSumberDaya, string> = { upah: 'Upah tenaga kerja', bahan: 'Material lain-lain', alat: 'Sewa alat' }
const URUT_JENIS: Record<JenisSumberDaya, number> = { upah: 0, bahan: 1, alat: 2 }
const AWALAN: Record<JenisSumberDaya, string> = { upah: 'L', bahan: 'M', alat: 'E' }

/** Kategori yang ditampilkan: isian sendiri, atau bawaan per jenis bila kosong. */
export const kategoriTampil = (s: Pick<SumberDaya, 'jenis' | 'kategori'>) => s.kategori?.trim() || KATEGORI_BAWAAN[s.jenis]

export interface GrupSd<S> { kategori: string; jenis: JenisSumberDaya; isi: S[] }

/** Kelompok per kategori: upah dulu, lalu material, lalu alat; kategori dalam jenis urut abjad; isi urut kode. */
export function kelompokkanSd<S extends Pick<SumberDaya, 'jenis' | 'kategori' | 'kode'>>(daftar: S[]): GrupSd<S>[] {
  const per = new Map<string, GrupSd<S>>()
  for (const s of daftar) {
    const kategori = kategoriTampil(s)
    const kunci = `${s.jenis}|${kategori}`
    const g = per.get(kunci) ?? { kategori, jenis: s.jenis, isi: [] }
    g.isi.push(s)
    per.set(kunci, g)
  }
  return [...per.values()]
    .map((g) => ({ ...g, isi: [...g.isi].sort((a, b) => a.kode.localeCompare(b.kode, 'id', { numeric: true })) }))
    .sort((a, b) => URUT_JENIS[a.jenis] - URUT_JENIS[b.jenis] || a.kategori.localeCompare(b.kategori, 'id'))
}

/** Kode berikutnya per jenis: L.xx (upah), M.xx (material), E.xx (alat), dua digit minimal. */
export function kodeSdBerikut(jenis: JenisSumberDaya, kodeAda: string[]): string {
  const awal = AWALAN[jenis]
  const pola = new RegExp(`^${awal}\\.(\\d+)$`, 'i')
  const n = Math.max(0, ...kodeAda.map((k) => Number(pola.exec(k.trim())?.[1] ?? 0))) + 1
  return `${awal}.${String(n).padStart(2, '0')}`
}
