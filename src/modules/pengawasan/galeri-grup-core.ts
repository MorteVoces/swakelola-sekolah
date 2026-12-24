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

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
/** 2026-12-24 → "24 Des". */
export const tanggalSingkat = (iso: string) => `${Number(iso.slice(8, 10))} ${BULAN[Number(iso.slice(5, 7)) - 1]}`

/** Dokumen yang memakai foto: laporan harian tanggalnya (bila laporannya ada) dan backup volume item. Kosong = belum dipakai. */
export function pemakaianFoto(f: FotoTgl & { rab_item_id: string | null }, tanggalLaporan: ReadonlySet<string>): string[] {
  const t = tanggalFoto(f)
  return [...(tanggalLaporan.has(t) ? [`Harian ${tanggalSingkat(t)}`] : []), ...(f.rab_item_id ? ['Backup volume'] : [])]
}
