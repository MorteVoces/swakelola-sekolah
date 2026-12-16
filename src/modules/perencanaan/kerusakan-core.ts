// Analisis kerusakan per ruang (format PUPR "Formulir Penilaian Kerusakan Bangunan"): bobot komponen × persentase rusak.
// Tahap 1 = pengamatan visual (ada/tidaknya kerusakan & dampak keselamatan, teks); tahap 2 = volume per tingkat kerusakan × faktor.
// Tanpa volume tahap 2, isian % rusak manual yang dipakai.

export const KELAS_RUSAK = [
  { label: 'Tidak rusak', faktor: 0 }, { label: 'Sangat ringan', faktor: 0.2 }, { label: 'Ringan', faktor: 0.35 },
  { label: 'Sedang', faktor: 0.5 }, { label: 'Berat', faktor: 0.7 }, { label: 'Sangat berat', faktor: 0.85 }, { label: 'Tidak sesuai/tidak ada', faktor: 1 },
] as const

export interface KomponenRusak {
  nama: string; bobot: number; rusak: number; keterangan: string
  satuan?: string
  /** volume total komponen (tahap 2) */
  volume?: number
  /** volume per tingkat kerusakan, urut KELAS_RUSAK (tahap 2) */
  kelas?: number[]
  /** tahap 1: pengamatan visual ada/tidaknya kerusakan dan indikasi dampak terhadap keselamatan */
  tahap1?: string
}

/** Bobot bawaan (bisa diubah per ruang); jumlahnya 100%. */
export const KOMPONEN_BAWAAN: KomponenRusak[] = [
  { nama: 'Struktur bawah (pondasi, sloof)', bobot: 12 },
  { nama: 'Struktur atas (kolom, balok, ring balok)', bobot: 25 },
  { nama: 'Dinding', bobot: 10 },
  { nama: 'Lantai', bobot: 7 },
  { nama: 'Kusen, pintu, dan jendela', bobot: 8 },
  { nama: 'Rangka atap', bobot: 13 },
  { nama: 'Penutup atap', bobot: 7 },
  { nama: 'Plafon', bobot: 7 },
  { nama: 'Instalasi listrik', bobot: 4 },
  { nama: 'Sanitasi dan air bersih', bobot: 3 },
  { nama: 'Pengecatan', bobot: 4 },
].map((k) => ({ ...k, rusak: 0, keterangan: '' }))

const b2 = (n: number) => Math.round(n * 100) / 100

export const adaTahap2 = (c: KomponenRusak) => (c.volume ?? 0) > 0 && (c.kelas ?? []).some((v) => v > 0)

export const PENGAMATAN_TAHAP1 = ['Tidak ada kerusakan', 'Tidak membahayakan keselamatan', 'Membahayakan keselamatan'] as const

export type SistemKomponen = 'Struktur' | 'Arsitektur' | 'Utilitas'
/** Pengelompokan sistem pada formulir PUPR, dari nama komponen. */
export function sistemKomponen(nama: string): SistemKomponen {
  const n = nama.toLowerCase()
  if (/listrik|sanitasi|air bersih|air kotor|drainase|plumbing|instalasi|hydrant|penangkal/.test(n)) return 'Utilitas'
  if (/struktur|pondasi|fondasi|sloof|kolom|balok|rangka atap|plat lantai|pelat|tangga/.test(n)) return 'Struktur'
  return 'Arsitektur'
}

/** % rusak komponen: tahap 2 (volume) bila terisi, selain itu isian manual. */
export function rusakKomponen(c: KomponenRusak): number {
  if (adaTahap2(c)) {
    const n = c.kelas!.reduce((s, v, i) => s + v * (KELAS_RUSAK[i]?.faktor ?? 0), 0)
    return b2(Math.min(100, (n / c.volume!) * 100))
  }
  return c.rusak
}

export function tingkatKerusakan(k: KomponenRusak[]): number {
  return b2(k.reduce((s, x) => s + (x.bobot * rusakKomponen(x)) / 100, 0))
}

export function klasifikasiKerusakan(persen: number): string {
  if (persen <= 30) return 'Rusak ringan'
  if (persen <= 45) return 'Rusak sedang'
  if (persen <= 65) return 'Rusak berat'
  return 'Rusak total'
}

export function validasiKomponen(k: KomponenRusak[]): string[] {
  const g: string[] = []
  if (k.some((x) => !x.nama.trim())) g.push('Nama komponen wajib diisi.')
  if (k.some((x) => !(x.rusak >= 0 && x.rusak <= 100))) g.push('Persentase rusak harus 0–100%.')
  if (k.some((x) => !(x.bobot >= 0))) g.push('Bobot komponen tidak boleh negatif.')
  for (const x of k) {
    const isi = (x.kelas ?? []).reduce((s, v) => s + v, 0)
    if (isi > (x.volume ?? 0) + 1e-9 && isi > 0) g.push(`Volume per tingkat kerusakan ${x.nama} melebihi volume total.`)
    if ((x.kelas ?? []).some((v) => !(v >= 0))) g.push(`Volume per tingkat kerusakan ${x.nama} tidak boleh negatif.`)
  }
  const total = b2(k.reduce((s, x) => s + x.bobot, 0))
  if (Math.abs(total - 100) > 0.001) g.push(`Total bobot komponen harus 100% (sekarang ${total.toLocaleString('id-ID')}%).`)
  return g
}
