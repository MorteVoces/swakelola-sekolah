// Logika murni Smart Gallery: tanggal laporan sebuah foto dan pengelompokan per minggu proyek.
import { mingguKe } from './progres-core'

type FotoTgl = { diambil_pada: string | null; dibuat_pada: string; tanggal_laporan?: string | null }

const lokal = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Tanggal laporan harian yang memakai foto: pilihan di galeri, kalau kosong tanggal diambil, lalu tanggal unggah. */
export const tanggalFoto = (f: FotoTgl): string => f.tanggal_laporan || lokal(f.diambil_pada ?? f.dibuat_pada)

/** Foto per minggu proyek (terbaru di atas, foto terbaru dulu). Minggu 0 = sebelum mulai atau tanggal mulai belum diisi. */
export function grupMinggu<T extends FotoTgl & { id: string }>(foto: T[], mulai: string | null): { minggu: number; foto: T[] }[] {
  const per = new Map<number, T[]>()
  for (const f of foto) {
    const m = mulai ? Math.max(0, mingguKe(mulai, tanggalFoto(f))) : 0
    per.set(m, [...(per.get(m) ?? []), f])
  }
  return [...per].sort((a, b) => b[0] - a[0])
    .map(([minggu, xs]) => ({ minggu, foto: xs.sort((a, b) => tanggalFoto(b).localeCompare(tanggalFoto(a)) || b.id.localeCompare(a.id)) }))
}
