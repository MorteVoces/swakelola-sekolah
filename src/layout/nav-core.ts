// Navigasi ala RumpakaSupervisor: tab dock bawah per proyek, tab aktif dari rute, aksi tombol + per jabatan.
import type { Jabatan } from '../lib/db-types'
import { bisa } from '../modules/tim/akses-core'

export type TabDock = 'rab' | 'harian' | 'kontrak' | 'keuangan' | 'dashboard' | 'cetak'
/** lihatSaja: tampil hanya karena "intip pekerjaan peran lain" (bukan jabatan sendiri). */
export interface SubDock { label: string; ket?: string; ke: string; lihatSaja?: boolean }
export interface ItemDock { tab: TabDock; label: string; ke: string; sub?: SubDock[]; lihatSaja?: boolean }
export interface PeranMenu { teamLeader: boolean; jabatan: Jabatan[]; intip?: boolean }

export function proyekDariPath(path: string): string | null {
  const m = /^\/proyek\/([^/]+)/.exec(path)
  return m && m[1] !== 'baru' ? m[1] : null
}

export function tabAktif(path: string): TabDock | null {
  const id = proyekDariPath(path)
  if (!id) return null
  const s = path.slice(`/proyek/${id}`.length) || '/'
  if (s === '/' || s.startsWith('/info')) return 'dashboard'
  if (/^\/(rab|jadwal|kerusakan)\b|^\/cetak\/(rab|boq|rpd|rpd-mingguan|rks|kerusakan|kurva-s)\b/.test(s)) return 'rab'
  if (/^\/(harian|galeri)\b|^\/cetak\/harian\b/.test(s)) return 'harian'
  if (/^\/(mc0|cco|backup)\b|^\/cetak\/(mc0|cco|backup)\b/.test(s)) return 'kontrak'
  if (/^\/(keuangan|pbj|kebutuhan|logistik)\b|^\/cetak\/(kebutuhan|logistik)\b/.test(s)) return 'keuangan'
  if (/^\/(laporan|cetak)\b/.test(s)) return 'cetak'
  return null
}

type Pemilik = Jabatan | 'semua'
interface SubDef extends SubDock { milik: Pemilik }
interface TabDef { tab: TabDock; label: string; ke: string; milik?: Pemilik; sub?: SubDef[] }

function daftarMenu(id: string): TabDef[] {
  const d = `/proyek/${id}`
  return [
    { tab: 'rab', label: 'RAB', ke: `${d}/rab`, sub: [
      { label: 'RAB', ket: 'susun & sahkan', ke: `${d}/rab`, milik: 'perencana' },
      { label: 'Kurva S & jadwal', ke: `${d}/jadwal`, milik: 'perencana' },
      { label: 'Analisis kerusakan', ke: `${d}/kerusakan`, milik: 'perencana' },
      { label: 'Backup volume rencana', ket: 'hitungan volume per item', ke: `${d}/rab/backup`, milik: 'perencana' },
    ] },
    { tab: 'harian', label: 'Harian', ke: `${d}/harian`, sub: [
      { label: 'Laporan harian', ket: 'isi per tanggal', ke: `${d}/harian`, milik: 'pengawas' },
    ] },
    { tab: 'kontrak', label: 'Kontrak', ke: `${d}/mc0`, sub: [
      { label: 'Mutual Check (MC 0%)', ke: `${d}/mc0`, milik: 'pengawas' },
      { label: 'Backup data volume', ket: 'ukuran lapangan per segmen', ke: `${d}/backup`, milik: 'pengawas' },
      { label: 'Addendum / CCO', ke: `${d}/cco`, milik: 'pengawas' },
    ] },
    { tab: 'keuangan', label: 'Keuangan', ke: `${d}/keuangan`, sub: [
      { label: 'Transaksi & buku', ke: `${d}/keuangan`, milik: 'admin' },
      { label: 'PBJ', ket: 'tujuh bukti per pembelian', ke: `${d}/pbj`, milik: 'admin' },
      { label: 'Logistik', ket: 'material masuk & keluar', ke: `${d}/logistik`, milik: 'admin' },
      { label: 'Kebutuhan material & HOK', ke: `${d}/kebutuhan`, milik: 'admin' },
      { label: 'Cetak buku & kuitansi', ke: `${d}/keuangan/cetak`, milik: 'admin' },
    ] },
    { tab: 'dashboard', label: 'Dashboard', ke: d, milik: 'semua' },
    { tab: 'cetak', label: 'Cetak', ke: `${d}/laporan`, milik: 'semua' },
  ]
}

/**
 * Menu dock per peran. Tanpa `o` (atau Team Leader): semua menu.
 * Jabatan lain hanya melihat pekerjaannya; dengan `intip`, menu peran lain ikut tampil bertanda "lihat saja".
 * Tab yang tinggal satu isi jadi tautan langsung.
 */
export function menuDock(id: string, o?: PeranMenu): ItemDock[] {
  const semua = !o || o.teamLeader
  const punya = (m: Pemilik) => semua || m === 'semua' || o!.jabatan.includes(m)
  const hasil: ItemDock[] = []
  for (const t of daftarMenu(id)) {
    if (!t.sub) {
      if (punya(t.milik ?? 'semua')) hasil.push({ tab: t.tab, label: t.label, ke: t.ke })
      else if (o?.intip) hasil.push({ tab: t.tab, label: t.label, ke: t.ke, lihatSaja: true })
      continue
    }
    const sub: SubDock[] = t.sub.flatMap(({ milik, ...s }) =>
      punya(milik) ? [s] : o?.intip ? [{ ...s, lihatSaja: true }] : [])
    if (!sub.length) continue
    if (sub.length === 1) hasil.push({ tab: t.tab, label: t.label, ke: sub[0].ke, ...(sub[0].lihatSaja ? { lihatSaja: true } : {}) })
    else hasil.push({ tab: t.tab, label: t.label, ke: t.ke, sub })
  }
  return hasil
}

export function aksiCepat(o: { teamLeader: boolean; jabatan: Jabatan[] }, id: string): { label: string; ke: string } {
  const d = `/proyek/${id}`
  // Team Leader juga boleh mengisi harian (lihat HalamanHarian)
  if (bisa(o, 'isi_harian') || o.teamLeader) return { label: 'Isi laporan harian hari ini', ke: `${d}/harian?isi=hari-ini` }
  if (bisa(o, 'kelola_keuangan')) return { label: 'Catat transaksi', ke: `${d}/keuangan` }
  if (bisa(o, 'kelola_rab')) return { label: 'Buka RAB', ke: `${d}/rab` }
  return { label: 'Lihat laporan harian', ke: `${d}/harian` }
}

const HALAMAN_INDUK = ['rab', 'kebutuhan', 'jadwal', 'kerusakan', 'harian', 'galeri', 'dokumen', 'riwayat', 'mc0', 'backup', 'cco', 'keuangan', 'pbj', 'logistik', 'laporan', 'info']

/** Halaman cetak satu modul → halaman modul itu di proyek lain (cetak/harian/… → harian). */
const INDUK_CETAK: Record<string, string> = {
  harian: 'harian', rab: 'rab', kebutuhan: 'kebutuhan', boq: 'rab', rpd: 'rab', rks: 'rab', kerusakan: 'kerusakan',
  'kurva-s': 'jadwal', 'rpd-mingguan': 'rab', mc0: 'mc0', cco: 'cco', logistik: 'logistik',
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
