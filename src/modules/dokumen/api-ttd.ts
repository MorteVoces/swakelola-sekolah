// Basis data penanda tangan (per kantor) dan susunan tanda tangan per dokumen per proyek.
import { useQuery } from '@tanstack/react-query'
import type { PeranPejabat } from '../../lib/db-types'
import { supabase } from '../../lib/supabase'

export type DokumenTtd = 'kerusakan'
export interface KolomTtd {
  pengantar?: string
  judul: string
  /** perencana = nama Perencana yang ditugaskan di proyek; peran = pejabat proyek; daftar = basis data penanda tangan; tulis = isian manual */
  sumber: 'perencana' | 'peran' | 'daftar' | 'tulis'
  peran?: PeranPejabat
  penanda_tangan_id?: string
  nama?: string
  nip?: string
}
export interface PenandaTangan { id: string; jabatan: string; nama: string; nip: string; instansi: string }

export const usePenandaTangan = () => useQuery({
  queryKey: ['penanda-tangan'],
  queryFn: async () => {
    const r = await supabase.from('penanda_tangan').select('id, jabatan, nama, nip, instansi').order('jabatan')
    if (r.error) throw new Error(r.error.message)
    return (r.data ?? []) as PenandaTangan[]
  },
})

export async function tambahPenandaTangan(p: Omit<PenandaTangan, 'id'>) {
  const r = await supabase.from('penanda_tangan').insert(p).select('id')
  if (r.error) throw new Error(r.error.message)
}

export const useTtdDokumen = (proyekId: string, dokumen: DokumenTtd) => useQuery({
  queryKey: ['ttd-dokumen', proyekId, dokumen],
  queryFn: async () => {
    const r = await supabase.from('ttd_dokumen').select('kolom').eq('proyek_id', proyekId).eq('dokumen', dokumen).maybeSingle()
    if (r.error) throw new Error(r.error.message)
    return (r.data?.kolom ?? null) as KolomTtd[] | null
  },
})

export async function simpanTtdDokumen(proyekId: string, dokumen: DokumenTtd, kolom: KolomTtd[]) {
  const r = await supabase.from('ttd_dokumen').upsert({ proyek_id: proyekId, dokumen, kolom }, { onConflict: 'proyek_id,dokumen' }).select('dokumen')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error('Hanya Perencana atau Team Leader yang bisa menyimpan susunan tanda tangan.')
}

/** Susunan tersimpan → kolom BlokTandaTangan (nama & NIP dari daftar penanda tangan bila dipilih). */
export function keKolomBlok(kolom: KolomTtd[], daftar: PenandaTangan[], perencana?: string) {
  return kolom.map((k) => {
    if (k.sumber === 'perencana') return { pengantar: k.pengantar, judul: k.judul, nama: perencana || undefined }
    if (k.sumber === 'peran') return { pengantar: k.pengantar, judul: k.judul, peran: k.peran }
    if (k.sumber === 'daftar') {
      const p = daftar.find((x) => x.id === k.penanda_tangan_id)
      return { pengantar: k.pengantar, judul: k.judul, nama: p?.nama || undefined, nip: p?.nip || undefined }
    }
    return { pengantar: k.pengantar, judul: k.judul, nama: k.nama || undefined, nip: k.nip || undefined }
  })
}
