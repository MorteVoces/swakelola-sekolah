// Logika murni Smart Gallery: tanggal laporan sebuah foto dan pengelompokan per minggu proyek.
import type { FotoPakai } from '../../lib/db-types'
import { mingguKe } from './progres-core'

type FotoTgl = { diambil_pada: string | null; dibuat_pada: string; tanggal_laporan?: string | null; pakai?: Partial<FotoPakai>[] }
type FotoItem = { rab_item_id: string | null; pakai?: Partial<FotoPakai>[] }

const lokal = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Tanggal laporan harian yang memakai foto: pilihan di galeri, kalau kosong tanggal diambil, lalu tanggal unggah. */
export const tanggalFoto = (f: FotoTgl): string => f.tanggal_laporan || lokal(f.diambil_pada ?? f.dibuat_pada)

/** Semua tanggal laporan harian yang memakai foto: tanggalnya sendiri dulu, lalu tanggal tambahan (urut). */
export const tanggalPakai = (f: FotoTgl): string[] =>
  [...new Set([tanggalFoto(f), ...(f.pakai ?? []).flatMap((x) => x.tanggal ?? []).sort()])]

/** Semua item RAB yang memakai foto sebagai bukti backup volume. */
export const itemPakai = (f: FotoItem): string[] =>
  [...new Set([f.rab_item_id, ...(f.pakai ?? []).map((x) => x.rab_item_id ?? null)].filter((x): x is string => !!x))]

/** Tanggal foto dalam satu periode laporan: tanggalnya sendiri bila masuk, kalau tidak tanggal tambahan pertama; null = di luar periode. */
export const tanggalDalam = (f: FotoTgl, dari: string | null | undefined, sampai: string): string | null =>
  tanggalPakai(f).find((t) => (!dari || t >= dari) && t <= sampai) ?? null

/** Foto per minggu proyek (terbaru di atas, foto terbaru dulu); foto yang dipakai di beberapa minggu muncul di tiap minggunya.
 * Minggu 0 = sebelum mulai atau tanggal mulai belum diisi. */
export function grupMinggu<T extends FotoTgl & { id: string }>(foto: T[], mulai: string | null): { minggu: number; foto: T[] }[] {
  const per = new Map<number, T[]>()
  for (const f of foto) {
    for (const m of new Set(tanggalPakai(f).map((t) => (mulai ? Math.max(0, mingguKe(mulai, t)) : 0)))) per.set(m, [...(per.get(m) ?? []), f])
  }
  return [...per].sort((a, b) => b[0] - a[0])
    .map(([minggu, xs]) => ({ minggu, foto: xs.sort((a, b) => tanggalFoto(b).localeCompare(tanggalFoto(a)) || b.id.localeCompare(a.id)) }))
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
/** 2026-12-24 → "24 Des". */
export const tanggalSingkat = (iso: string) => `${Number(iso.slice(8, 10))} ${BULAN[Number(iso.slice(5, 7)) - 1]}`

/** Nama CCO pada label foto dan pilihan tujuan. */
export const namaCco = (c: { nomor: string; tanggal: string }) => c.nomor.trim() || `CCO ${tanggalSingkat(c.tanggal)}`

/** Dokumen yang memakai foto: laporan harian (bila laporannya ada), backup volume item, dan CCO. Kosong = belum dipakai. */
export function pemakaianFoto(f: FotoTgl & { rab_item_id: string | null }, tanggalLaporan: ReadonlySet<string>): string[] {
  const nItem = itemPakai(f).length
  return [
    ...tanggalPakai(f).filter((t) => tanggalLaporan.has(t)).map((t) => `Harian ${tanggalSingkat(t)}`),
    ...(nItem ? [nItem > 1 ? `Backup volume (${nItem} item)` : 'Backup volume'] : []),
    ...(f.pakai ?? []).flatMap((x) => (x.cco_id ? [x.cco ? namaCco(x.cco) : 'CCO'] : [])),
  ]
}
