// Pengaturan petugas lintas sekolah (murni).
import type { Jabatan } from '../../lib/db-types'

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
