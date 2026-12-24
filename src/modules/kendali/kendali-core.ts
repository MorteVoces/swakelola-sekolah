// Kendali Team Leader (murni): keputusan yang menunggu dan proyek yang belum siap jalan.
import { JABATAN, type Jabatan, type Proyek } from '../../lib/db-types'
import { tahapRab } from '../ahsp-rab/status-rab-core'
import { LABEL_JABATAN } from '../tim/akses-core'
import type { Petugas } from '../tim/petugas-core'

export interface UsulanCco { id: string; proyek_id: string; nomor: string; tanggal: string; alasan: string; dibuat_oleh: string | null }
export interface UsulanJadwal { id: string; proyek_id: string; nomor: number; alasan: string; dibuat_oleh: string | null; dibuat_pada: string }
export interface Keputusan {
  kunci: string; jenis: 'rab' | 'cco' | 'jadwal'; proyekId: string; sekolah: string; judul: string; ket: string
  oleh: string | null; /** Tanggal mulai menunggu, YYYY-MM-DD. */ sejak: string; ccoId?: string
}

/** Semua yang menunggu keputusan di proyek berjalan, yang paling lama menunggu di atas. */
export function susunKeputusan(proyek: Proyek[], cco: UsulanCco[], jadwal: UsulanJadwal[]): Keputusan[] {
  const per = new Map(proyek.filter((p) => !p.diarsipkan_pada).map((p) => [p.id, p]))
  const hasil: Keputusan[] = []
  for (const p of per.values()) if (tahapRab(p) === 'dicek') hasil.push({ kunci: `rab-${p.id}`, jenis: 'rab', proyekId: p.id, sekolah: p.nama_sekolah, judul: 'RAB menunggu dicek', ket: '', oleh: p.rab_diajukan_oleh ?? null, sejak: String(p.rab_diajukan_pada).slice(0, 10) })
  for (const c of cco) { const p = per.get(c.proyek_id); if (p) hasil.push({ kunci: `cco-${c.id}`, jenis: 'cco', proyekId: p.id, sekolah: p.nama_sekolah, judul: `Usulan ${c.nomor || 'CCO'}`, ket: c.alasan, oleh: c.dibuat_oleh, sejak: c.tanggal, ccoId: c.id }) }
  for (const r of jadwal) { const p = per.get(r.proyek_id); if (p) hasil.push({ kunci: `jadwal-${r.id}`, jenis: 'jadwal', proyekId: p.id, sekolah: p.nama_sekolah, judul: `Revisi jadwal #${r.nomor}`, ket: r.alasan, oleh: r.dibuat_oleh, sejak: r.dibuat_pada.slice(0, 10) }) }
  return hasil.sort((a, b) => a.sejak.localeCompare(b.sejak) || a.sekolah.localeCompare(b.sekolah))
}

/** Nama petugas per jabatan di satu proyek. Hanya orang yang masih aktif. */
export function timProyek(proyekId: string, petugas: Petugas[], anggota: { id: string; nama: string; aktif: boolean }[]): Record<Jabatan, { id: string; nama: string }[]> {
  const aktif = new Map(anggota.filter((a) => a.aktif).map((a) => [a.id, a]))
  const hasil: Record<Jabatan, { id: string; nama: string }[]> = { perencana: [], pengawas: [], admin: [] }
  for (const t of petugas) { const a = aktif.get(t.pengguna_id); if (t.proyek_id === proyekId && a) hasil[t.jabatan].push({ id: a.id, nama: a.nama }) }
  return hasil
}

/** Tanda proyek yang belum siap jalan: tim kosong, atau RAB terkunci tetapi tanggal mulai belum diisi. */
export function tandaPersiapan(p: Pick<Proyek, 'status_rab' | 'tanggal_mulai'>, tim: Record<Jabatan, unknown[]>): string[] {
  const kosong = JABATAN.filter((j) => !tim[j].length)
  return [
    ...(kosong.length === JABATAN.length ? ['Belum ada tim'] : kosong.map((j) => `Belum ada ${LABEL_JABATAN[j].toLowerCase()}`)),
    ...(p.status_rab !== 'draf' && !p.tanggal_mulai ? ['Tanggal mulai belum diisi'] : []),
  ]
}
