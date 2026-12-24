// Master TTD (daftar penanda tangan per kantor), susunan tanda tangan per jenis dokumen, dan teks dokumen yang diubah di kertas.
import { useQuery } from '@tanstack/react-query'
import { ambilSemua } from '../../lib/ambil-semua'
import { supabase } from '../../lib/supabase'
import type { PenandaTangan, SusunanTtd } from './atur-core'

export const usePenandaTangan = () => useQuery({
  queryKey: ['penanda-tangan'],
  queryFn: async () => {
    const r = await supabase.from('penanda_tangan').select('id, jabatan, nama, nip, instansi').order('jabatan').order('nama').order('id')
    if (r.error) throw new Error(r.error.message)
    return (r.data ?? []) as PenandaTangan[]
  },
})

const TIDAK_BERHAK = 'Tidak tersimpan: peran Anda tidak mengatur bagian ini.'

export async function simpanPenandaTangan({ id, ...p }: Omit<PenandaTangan, 'id'> & { id?: string }) {
  const r = id ? await supabase.from('penanda_tangan').update(p).eq('id', id).select('id') : await supabase.from('penanda_tangan').insert(p).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error(TIDAK_BERHAK)
}

export async function hapusPenandaTangan(id: string) {
  const r = await supabase.from('penanda_tangan').delete().eq('id', id).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error(TIDAK_BERHAK)
}

export interface AturanDokumen { ttd: Record<string, SusunanTtd>; teks: Record<string, string> }
export const kunciTeks = (dokumen: string, lembar: string, kunci: string) => `${dokumen}|${lembar}|${kunci}`

export const useAturanDokumen = (proyekId: string) => useQuery({
  queryKey: ['atur-dokumen', proyekId],
  queryFn: async (): Promise<AturanDokumen> => {
    const [a, b] = await Promise.all([
      supabase.from('ttd_dokumen').select('dokumen, kolom, ukuran').eq('proyek_id', proyekId),
      ambilSemua<{ dokumen: string; lembar: string; kunci: string; teks: string }>((dari, sampai) =>
        supabase.from('teks_dokumen').select('dokumen, lembar, kunci, teks').eq('proyek_id', proyekId).order('dokumen').order('lembar').order('kunci').range(dari, sampai)),
    ])
    if (a.error) throw new Error(a.error.message)
    return {
      ttd: Object.fromEntries((a.data ?? []).map((x) => [x.dokumen, { kolom: x.kolom, ukuran: x.ukuran ?? {} } as SusunanTtd])),
      teks: Object.fromEntries(b.map((x) => [kunciTeks(x.dokumen, x.lembar, x.kunci), x.teks])),
    }
  },
})

export async function simpanTtdDokumen(proyekId: string, dokumen: string[], s: SusunanTtd) {
  const r = await supabase.from('ttd_dokumen')
    .upsert(dokumen.map((d) => ({ proyek_id: proyekId, dokumen: d, kolom: s.kolom, ukuran: s.ukuran })), { onConflict: 'proyek_id,dokumen' }).select('dokumen')
  if (r.error) throw new Error(r.error.message)
  if (r.data?.length !== dokumen.length) throw new Error(TIDAK_BERHAK)
}

export async function hapusTtdDokumen(proyekId: string, dokumen: string) {
  const r = await supabase.from('ttd_dokumen').delete().eq('proyek_id', proyekId).eq('dokumen', dokumen)
  if (r.error) throw new Error(r.error.message)
}

/** Teks null = kembali ke teks bawaan. */
export async function simpanTeksDokumen(proyekId: string, k: { dokumen: string; lembar: string; kunci: string }, teks: string | null) {
  const t = supabase.from('teks_dokumen')
  const r = teks === null
    ? await t.delete().match({ proyek_id: proyekId, ...k }).select('kunci')
    : await t.upsert({ proyek_id: proyekId, ...k, teks }, { onConflict: 'proyek_id,dokumen,lembar,kunci' }).select('kunci')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error(TIDAK_BERHAK)
}

/** Catatan laporan harian yang diketik di kertas: mengubah laporan hariannya. */
export async function ubahCatatanHarian(id: string, isi: Partial<Record<'catatan' | 'kendala' | 'rencana_besok', string>>) {
  const r = await supabase.from('laporan_harian').update(isi).eq('id', id).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error(TIDAK_BERHAK)
}
export async function ubahKeteranganFoto(id: string, keterangan: string) {
  const r = await supabase.from('foto').update({ keterangan }).eq('id', id).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error(TIDAK_BERHAK)
}
