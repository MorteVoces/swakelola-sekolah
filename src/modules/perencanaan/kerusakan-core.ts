// Analisis kerusakan per ruang: bobot komponen bangunan × persentase kerusakan.

export interface KomponenRusak { nama: string; bobot: number; rusak: number; keterangan: string }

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

export function tingkatKerusakan(k: KomponenRusak[]): number {
  return b2(k.reduce((s, x) => s + (x.bobot * x.rusak) / 100, 0))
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
  const total = b2(k.reduce((s, x) => s + x.bobot, 0))
  if (Math.abs(total - 100) > 0.001) g.push(`Total bobot komponen harus 100% (sekarang ${total.toLocaleString('id-ID')}%).`)
  return g
}
