// Riwayat perubahan per proyek (tabel riwayat, dibaca sesuai RLS) dan urungkan satu perubahan.
import { useInfiniteQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { kolomIsian, KUNCI_URUNGKAN, MODUL_RIWAYAT, rencanaUrungkan, type Riwayat } from './riwayat-core'

const PER_HALAMAN = 50

export const useRiwayat = (proyekId: string, modul: string) => useInfiniteQuery({
  queryKey: ['riwayat', proyekId, modul],
  initialPageParam: null as number | null,
  queryFn: async ({ pageParam }) => {
    let q = supabase.from('riwayat').select('*').eq('proyek_id', proyekId).order('id', { ascending: false }).limit(PER_HALAMAN)
    const m = MODUL_RIWAYAT.find((x) => x.id === modul)
    if (m) q = q.in('tabel', m.tabel)
    if (pageParam) q = q.lt('id', pageParam)
    const r = await q
    if (r.error) throw new Error(r.error.message)
    return (r.data ?? []) as Riwayat[]
  },
  getNextPageParam: (akhir) => (akhir.length === PER_HALAMAN ? akhir[akhir.length - 1].id : null),
})

/** Kembalikan kolom yang berubah ke nilai lamanya, hanya bila data sekarang masih sama dengan hasil perubahan itu. */
export async function urungkanRiwayat(r: Riwayat) {
  const kolomKunci = KUNCI_URUNGKAN[r.tabel]
  if (!kolomKunci) throw new Error('Perubahan ini tidak bisa diurungkan.')
  const nilai = r.baris_id.split('|')
  const kunci = Object.fromEntries(kolomKunci.map((k, i) => [k, nilai[i]]))
  const s = await supabase.from(r.tabel).select(kolomIsian(r).join(',')).match(kunci).maybeSingle()
  if (s.error) throw new Error(s.error.message)
  const rencana = rencanaUrungkan(r, (s.data as Record<string, unknown> | null) ?? null)
  if ('galat' in rencana) throw new Error(rencana.galat)
  const u = await supabase.from(rencana.tabel).update(rencana.isi).match(rencana.kunci).select(kolomKunci[0])
  if (u.error) throw new Error(u.error.message)
  if (!u.data?.length) throw new Error('Anda tidak berhak mengubah data ini.')
}
