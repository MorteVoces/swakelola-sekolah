import { useQuery } from '@tanstack/react-query'
import { ambilSemua } from '../../lib/ambil-semua'
import { supabase } from '../../lib/supabase'
import type { Pbj, PbjHarga, PbjItem, PbjPenyedia } from './pbj-core'

const cek = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}

/** Urutan baca berhalaman harus unik (diakhiri kunci primer). */
export const URUT_PBJ: Record<string, string[]> = {
  pbj: ['tanggal_perencanaan', 'id'], pbj_penyedia: ['urutan', 'id'], pbj_item: ['urutan', 'id'], pbj_harga: ['item_id', 'penyedia_id'],
}
const semua = <T>(tabel: string, proyekId: string) =>
  ambilSemua<T>((a, z) => URUT_PBJ[tabel].reduce((q, k) => q.order(k), supabase.from(tabel).select('*').eq('proyek_id', proyekId)).range(a, z))

type Baris<T> = T & { pbj_id: string }

export async function ambilPbj(proyekId: string): Promise<Pbj[]> {
  const [paket, penyedia, item, harga] = await Promise.all([
    semua<Omit<Pbj, 'penyedia' | 'item'>>('pbj', proyekId),
    semua<Baris<PbjPenyedia>>('pbj_penyedia', proyekId),
    semua<Baris<Omit<PbjItem, 'harga'>>>('pbj_item', proyekId),
    semua<Baris<PbjHarga & { item_id: string }>>('pbj_harga', proyekId),
  ])
  return paket.map((p) => ({
    ...p,
    alokasi: Number(p.alokasi), biaya_kirim: Number(p.biaya_kirim),
    penyedia: penyedia.filter((s) => s.pbj_id === p.id),
    item: item.filter((i) => i.pbj_id === p.id).map((i) => ({
      ...i, jumlah: Number(i.jumlah),
      harga: harga.filter((h) => h.item_id === i.id).map((h) => ({
        penyedia_id: h.penyedia_id, harga: Number(h.harga), harga_nego: h.harga_nego === null ? null : Number(h.harga_nego),
      })),
    })),
  }))
}

export const usePbj = (proyekId: string) => useQuery({ queryKey: ['pbj', proyekId], queryFn: () => ambilPbj(proyekId) })

/** Paket beserta penyedia, barang, dan harga disimpan dalam satu transaksi database (simpan_pbj). */
export async function simpanPbj(p: Pbj) {
  cek(await supabase.rpc('simpan_pbj', { p }))
}

export async function hapusPbj(id: string) {
  cek(await supabase.from('pbj').delete().eq('id', id).select('id'))
}
