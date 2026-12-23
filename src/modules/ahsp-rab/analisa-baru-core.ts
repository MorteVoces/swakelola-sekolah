// Logika murni jendela analisa: kode usulan dan hitung format A–F (A tenaga, B material, C alat, D, E O&P, F).
import type { JenisSumberDaya } from '../../lib/db-types'
import { dariRupiah, kali, keRupiah, parseDes, parseDesKetik } from './desimal'
import { JENIS_PEKERJAAN, KELOMPOK_LAIN, kelompokOtomatis } from './kelompok-core'

/** Kode berikutnya untuk awalan tertentu, mis. KST-0004 setelah KST-0003 (4 digit, abaikan kode lain). */
export function kodeBerikut(awalan: string, kodeAda: string[]): string {
  const pola = new RegExp(`^${awalan}-(\\d+)$`, 'i')
  const terbesar = Math.max(0, ...kodeAda.map((k) => Number(pola.exec(k.trim())?.[1] ?? 0)))
  return `${awalan}-${String(terbesar + 1).padStart(4, '0')}`
}

export const kodeCustomBerikut = (kodeAda: string[]) => kodeBerikut('KST', kodeAda)

const AWALAN: Record<string, string> = {
  'Pekerjaan persiapan': 'PRS', 'Pekerjaan bongkaran': 'BGK', 'Pekerjaan pengecatan': 'CAT', 'Pekerjaan tanah': 'TNH',
  'Pekerjaan pondasi': 'PDS', 'Pekerjaan beton': 'BTN', 'Pekerjaan dinding': 'DND', 'Pekerjaan atap': 'ATP',
  'Pekerjaan plafon': 'PLF', 'Pekerjaan kusen, pintu & jendela': 'KSN', 'Pekerjaan lantai': 'LNT', 'Pekerjaan sanitasi': 'SNT',
  'Pekerjaan listrik': 'LST', 'Pekerjaan perabot': 'PRB',
}
/** Kategori pekerjaan untuk kode analisa custom (urutan = urutan jenis pekerjaan RAB); lain-lain tetap KST. */
export const KATEGORI_KODE: { nama: string; awalan: string }[] = [
  ...JENIS_PEKERJAAN.map(([nama]) => ({ nama, awalan: AWALAN[nama] })),
  { nama: KELOMPOK_LAIN, awalan: 'KST' },
]
/** Kode berikut dalam satu kategori, mis. Pekerjaan beton → BTN-0008. */
export function kodeKategoriBerikut(kategori: string, kodeAda: string[]): string {
  return kodeBerikut(KATEGORI_KODE.find((k) => k.nama === kategori)?.awalan ?? 'KST', kodeAda)
}
/** Kategori kode yang ditebak dari uraian analisa. */
export const kategoriKode = (uraian: string) => kelompokOtomatis(uraian)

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

/**
 * Tenaga kerja yang langsung disiapkan di analisa baru (koefisien kosong): pekerja, tukang, kepala tukang, mandor.
 * Nama persis didahulukan, lalu yang berawalan sama; yang tidak ada di pustaka dilewati.
 */
export function tenagaBawaan<S extends { id: string; nama: string; jenis: string }>(sd: S[]): S[] {
  const upah = sd.filter((s) => s.jenis === 'upah')
  const nama = (s: S) => s.nama.trim().toLowerCase()
  return ['pekerja', 'tukang', 'kepala tukang', 'mandor'].flatMap((n) => {
    const s = upah.find((x) => nama(x) === n) ?? upah.find((x) => nama(x).startsWith(`${n} `))
    return s ? [s] : []
  })
}
