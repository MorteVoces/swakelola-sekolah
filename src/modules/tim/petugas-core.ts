// Pengaturan petugas lintas sekolah (murni).
import { JABATAN, type Jabatan, type Pengguna } from '../../lib/db-types'

export interface Petugas { proyek_id: string; pengguna_id: string; jabatan: Jabatan }

/** Perubahan supaya petugas satu jabatan di satu sekolah menjadi persis `pilih`. */
export function bedaPetugas(semua: Petugas[], proyekId: string, jabatan: Jabatan, pilih: string[]): { tambah: Petugas[]; cabut: Petugas[] } {
  const lama = semua.filter((t) => t.proyek_id === proyekId && t.jabatan === jabatan)
  return {
    tambah: pilih.filter((id) => !lama.some((t) => t.pengguna_id === id)).map((pengguna_id) => ({ proyek_id: proyekId, pengguna_id, jabatan })),
    cabut: lama.filter((t) => !pilih.includes(t.pengguna_id)),
  }
}

/** Tugaskan satu orang ke banyak sekolah sekaligus; sekolah yang sudah ditugasi dilewati. */
export const tugasBaru = (semua: Petugas[], proyekIds: string[], penggunaId: string, jabatan: Jabatan): Petugas[] => proyekIds
  .filter((p) => !semua.some((t) => t.proyek_id === p && t.pengguna_id === penggunaId && t.jabatan === jabatan))
  .map((proyek_id) => ({ proyek_id, pengguna_id: penggunaId, jabatan }))

export const jumlahSekolah = (semua: Petugas[], penggunaId: string, berjalan: ReadonlySet<string>) =>
  new Set(semua.filter((t) => t.pengguna_id === penggunaId && berjalan.has(t.proyek_id)).map((t) => t.proyek_id)).size

/** Orang yang sedang diseret atau dipilih; `asal` terisi bila diambil dari kotak tugas (dipindah, bukan ditambah). */
export interface Pegangan { id: string; asal?: Petugas }

/** Perubahan saat orang ditaruh di satu jabatan (di satu atau banyak sekolah). null = tidak ada yang berubah. */
export function taruhOrang(semua: Petugas[], p: Pegangan, proyekIds: string[], jabatan: Jabatan): { tambah: Petugas[]; cabut: Petugas[] } | null {
  const ditempatAsal = p.asal && p.asal.jabatan === jabatan && proyekIds.includes(p.asal.proyek_id)
  const tambah = tugasBaru(semua, proyekIds, p.id, jabatan)
  const cabut = p.asal && !ditempatAsal ? [p.asal] : []
  return tambah.length || cabut.length ? { tambah, cabut } : null
}

const sama = (a: Petugas, b: Petugas) => a.proyek_id === b.proyek_id && a.pengguna_id === b.pengguna_id && a.jabatan === b.jabatan
/** Daftar petugas setelah perubahan, supaya layar langsung ikut sebelum server menjawab. */
export const terapkanPetugas = (semua: Petugas[], tambah: Petugas[], cabut: Petugas[]): Petugas[] =>
  [...semua.filter((t) => !cabut.some((c) => sama(c, t))), ...tambah.filter((t) => !semua.some((s) => sama(s, t)))]

/** "Budi Santoso" → "BS", "Rani" → "RA" */
export function inisial(nama: string): string {
  const k = nama.trim().split(/\s+/)
  return (k.length > 1 ? k[0][0] + k[k.length - 1][0] : k[0].slice(0, 2)).toUpperCase()
}

/** Peran utama: yang diberikan Team Leader, atau kalau belum diisi, jabatan yang paling sering ditugaskan. */
export function peranUtama(o: Pick<Pengguna, 'id' | 'jabatan_utama'>, tugas: Petugas[]): Jabatan | null {
  if (o.jabatan_utama) return o.jabatan_utama
  const n = (j: Jabatan) => tugas.filter((t) => t.pengguna_id === o.id && t.jabatan === j).length
  const [teratas] = [...JABATAN].sort((a, b) => n(b) - n(a))
  return n(teratas) > 0 ? teratas : null
}
