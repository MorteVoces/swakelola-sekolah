// Potongan yang dipakai semua tab halaman Keuangan.
import type { ReactNode } from 'react'
import { ringkasHasil, satuPerSatu } from '../../layout/pilih-baris-core'
import { tanya } from '../../layout/Tanya'
import { formatRupiah } from '../../lib/format'
import type { Kas } from './keuangan-core'

export const rp = (n: number) => formatRupiah(n)
export const NAMA_KAS: Record<Kas, string> = { tunai: 'kas tunai', bank: 'bank' }
export const tanyaSaldo = (kas: Kas, kurang: number) =>
  tanya(`Saldo ${NAMA_KAS[kas]} kurang ${rp(kurang)}. Tetap catat? Periksa dulu apakah kasnya sudah benar atau ada dana masuk dan pindah buku yang belum dicatat.`, { ya: 'Tetap catat' })

export function Bidang({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <div><label className="label" htmlFor={id}>{label}</label>{children}</div>
}

export type Jalankan = (f: () => Promise<unknown>) => Promise<boolean>

/** Aksi hapus untuk baris yang dicentang, dipakai semua daftar di halaman ini. */
export const hapusBanyak = (sebutan: string, hapus: (id: string) => Promise<unknown>, jalankan: Jalankan) => (ids: string[]) => [{
  label: 'Hapus', bahaya: true, jalankan: async () => {
    if (!await tanya(`Hapus ${ids.length} ${sebutan}? Tidak bisa dikembalikan.`)) return
    let hasil = ''
    void jalankan(async () => {
      const h = await satuPerSatu(ids, hapus)
      if (h.gagal.length) hasil = ringkasHasil(h, sebutan)
      // Kegagalan sebagian: daftar tetap dimuat ulang supaya yang sudah terhapus hilang dari layar
      return h
    }).then(() => { if (hasil) void jalankan(() => Promise.reject(new Error(hasil))) })
  },
}]
export const hapusSatu = (label: string, jalankan: () => void) => ({ label: 'Hapus', bahaya: true, jalankan: async () => { if (await tanya(`${label}?`)) jalankan() } })

export function TombolHapus({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="btn btn-icon btn-ghost btn-danger" aria-label={label} onClick={async () => { if (await tanya(`${label}?`)) onClick() }}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
    </button>
  )
}
