// Navigasi ala RumpakaSupervisor: tab dock bawah per proyek, tab aktif dari rute, aksi tombol + per jabatan.
import type { Jabatan } from '../lib/db-types'
import { bisa } from '../modules/tim/akses-core'

export type TabDock = 'rab' | 'harian' | 'kontrak' | 'keuangan' | 'dashboard' | 'cetak'
export interface ItemDock { tab: TabDock; label: string; ke: string; sub?: { label: string; ket?: string; ke: string }[] }

export function proyekDariPath(path: string): string | null {
  const m = /^\/proyek\/([^/]+)/.exec(path)
  return m && m[1] !== 'baru' ? m[1] : null
}

export function tabAktif(path: string): TabDock | null {
  const id = proyekDariPath(path)
  if (!id) return null
  const s = path.slice(`/proyek/${id}`.length) || '/'
  if (s === '/' || s.startsWith('/info')) return 'dashboard'
  if (/^\/(rab|kebutuhan|jadwal|kerusakan)\b|^\/cetak\/(rab|kebutuhan|boq|rpd|rks|kerusakan|kurva-s)\b/.test(s)) return 'rab'
  if (/^\/(harian|galeri)\b|^\/cetak\/harian\b/.test(s)) return 'harian'
  if (/^\/(mc0|cco)\b|^\/cetak\/(mc0|cco)\b/.test(s)) return 'kontrak'
  if (/^\/(keuangan|pbj)\b/.test(s)) return 'keuangan'
  if (/^\/(laporan|cetak)\b/.test(s)) return 'cetak'
  return null
}

export function menuDock(id: string): ItemDock[] {
  const d = `/proyek/${id}`
  return [
    { tab: 'rab', label: 'RAB', ke: `${d}/rab`, sub: [
      { label: 'RAB', ket: 'susun & sahkan', ke: `${d}/rab` },
      { label: 'Kebutuhan material & HOK', ke: `${d}/kebutuhan` },
      { label: 'Kurva S & jadwal', ke: `${d}/jadwal` },
      { label: 'Analisis kerusakan', ke: `${d}/kerusakan` },
    ] },
    { tab: 'harian', label: 'Harian', ke: `${d}/harian`, sub: [
      { label: 'Laporan harian', ket: 'isi per tanggal', ke: `${d}/harian` },
      { label: 'Galeri foto', ket: 'tag per ruang & tahap', ke: `${d}/galeri` },
    ] },
    { tab: 'kontrak', label: 'Kontrak', ke: `${d}/mc0`, sub: [
      { label: 'Mutual Check (MC 0%)', ke: `${d}/mc0` },
      { label: 'Addendum / CCO', ke: `${d}/cco` },
    ] },
    { tab: 'keuangan', label: 'Keuangan', ke: `${d}/keuangan`, sub: [
      { label: 'Transaksi & buku', ke: `${d}/keuangan` },
      { label: 'PBJ', ket: 'tujuh bukti per pembelian', ke: `${d}/pbj` },
      { label: 'Cetak buku & kuitansi', ke: `${d}/keuangan/cetak` },
    ] },
    { tab: 'dashboard', label: 'Dashboard', ke: d },
    { tab: 'cetak', label: 'Cetak', ke: `${d}/laporan` },
  ]
}

export function aksiCepat(o: { teamLeader: boolean; jabatan: Jabatan[] }, id: string): { label: string; ke: string } {
  const d = `/proyek/${id}`
  // Team Leader juga boleh mengisi harian (lihat HalamanHarian)
  if (bisa(o, 'isi_harian') || o.teamLeader) return { label: 'Isi laporan harian hari ini', ke: `${d}/harian?isi=hari-ini` }
  if (bisa(o, 'kelola_keuangan')) return { label: 'Catat transaksi', ke: `${d}/keuangan` }
  if (bisa(o, 'kelola_rab')) return { label: 'Buka RAB', ke: `${d}/rab` }
  return { label: 'Lihat laporan harian', ke: `${d}/harian` }
}

const HALAMAN_INDUK = ['rab', 'kebutuhan', 'jadwal', 'kerusakan', 'harian', 'galeri', 'mc0', 'cco', 'keuangan', 'pbj', 'laporan', 'info']

/** Halaman cetak satu modul → halaman modul itu di proyek lain (cetak/harian/… → harian). */
const INDUK_CETAK: Record<string, string> = {
  harian: 'harian', rab: 'rab', kebutuhan: 'kebutuhan', boq: 'rab', rpd: 'rab', rks: 'rab', kerusakan: 'kerusakan',
  'kurva-s': 'jadwal', mc0: 'mc0', cco: 'cco',
}

/** Rute saat proyek diganti dari sidebar: halaman sejenis di proyek lain; halaman rincian/cetak kembali ke induknya. */
export function pindahProyek(path: string, idBaru: string): string {
  const id = proyekDariPath(path)
  const d = `/proyek/${idBaru}`
  if (!id) return d
  const seg = path.slice(`/proyek/${id}`.length).split('/').filter(Boolean)
  if (!seg.length) return d
  if (HALAMAN_INDUK.includes(seg[0])) return `${d}/${seg[0]}`
  if (seg[0] === 'cetak') return `${d}/${INDUK_CETAK[seg[1]] ?? 'laporan'}`
  return d
}
