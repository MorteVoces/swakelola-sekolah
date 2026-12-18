// Laporan harian ala RumpakaSupervisor: daftar minggu (mode Mingguan) dan kelengkapan isian per hari.
import { jumlahMinggu, mingguKe, rentangMinggu } from './progres-core'

export interface MingguHarian { minggu: number; mulai: string; selesai: string; hari: number; rencana: number; realisasi: number | null; deviasi: number | null; status: 'selesai' | 'berjalan' | 'akan' }

const dua = (n: number) => Math.round(n * 100) / 100

/** Rencana & realisasi = kurva S kumulatif (%) per minggu; realisasi minggu yang belum dimulai dikosongkan. */
export function daftarMingguHarian(o: { mulai: string; nMinggu: number; hariIni: string; tanggalLaporan: string[]; rencana: number[]; realisasi: number[] }): MingguHarian[] {
  return Array.from({ length: o.nMinggu }, (_, i) => {
    const r = rentangMinggu(o.mulai, i + 1)
    const status = o.hariIni > r.selesai ? 'selesai' : o.hariIni >= r.mulai ? 'berjalan' : 'akan'
    const rencana = dua(o.rencana[i] ?? 0)
    const realisasi = status === 'akan' ? null : dua(o.realisasi[i] ?? 0)
    return {
      minggu: i + 1, mulai: r.mulai, selesai: r.selesai,
      hari: o.tanggalLaporan.filter((t) => t >= r.mulai && t <= r.selesai).length,
      rencana, realisasi, deviasi: realisasi === null ? null : dua(realisasi - rencana), status,
    }
  })
}

export type BagianHarian = 'tenaga' | 'kegiatan' | 'cuaca' | 'foto'
export function kelengkapanHarian(o: { tenaga: number; kegiatan: number; cuaca: boolean; foto: number }): { lengkap: boolean; kurang: BagianHarian[] } {
  const kurang: BagianHarian[] = []
  if (o.tenaga <= 0) kurang.push('tenaga')
  if (o.kegiatan <= 0) kurang.push('kegiatan')
  if (!o.cuaca) kurang.push('cuaca')
  if (o.foto <= 0) kurang.push('foto')
  return { lengkap: !kurang.length, kurang }
}

/** Minggu berjalan sebuah proyek bagi pengawas dan apakah minggu itu sudah punya laporan; null bila belum mulai. */
export function statusMingguIni(o: { tanggalMulai: string | null; durasiHari: number | null; hariIni: string; tanggalLaporan: string[] }): { minggu: number; nMinggu: number; sudahDiisi: boolean } | null {
  if (!o.tanggalMulai || o.hariIni < o.tanggalMulai) return null
  const nMinggu = jumlahMinggu(o.durasiHari ?? 120)
  const minggu = Math.min(nMinggu, Math.max(1, mingguKe(o.tanggalMulai, o.hariIni)))
  const { mulai, selesai } = rentangMinggu(o.tanggalMulai, minggu)
  return { minggu, nMinggu, sudahDiisi: o.tanggalLaporan.some((t) => t >= mulai && t <= selesai) }
}
