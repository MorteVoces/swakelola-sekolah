// Smart Gallery: grup foto buatan sendiri dan pemindahan foto ke laporan harian / backup data.
import { useQuery } from '@tanstack/react-query'
import { ambilSemua } from '../../lib/ambil-semua'
import { supabase } from '../../lib/supabase'

export interface FotoGrup { id: string; proyek_id: string; nama: string; dibuat_pada: string }
export interface FotoGrupIsi { grup_id: string; foto_id: string }

export const useFotoGrup = (proyekId: string) => useQuery({
  queryKey: ['foto-grup', proyekId],
  queryFn: async () => {
    const [g, i] = await Promise.all([
      supabase.from('foto_grup').select('id, proyek_id, nama, dibuat_pada').eq('proyek_id', proyekId).order('dibuat_pada'),
      ambilSemua<FotoGrupIsi>((a, z) => supabase.from('foto_grup_isi').select('grup_id, foto_id').eq('proyek_id', proyekId).order('grup_id').order('foto_id').range(a, z)),
    ])
    if (g.error) throw new Error(g.error.message)
    return { grup: (g.data ?? []) as FotoGrup[], isi: i }
  },
})

const cek = (r: { error: { message: string } | null; data: unknown[] | null }, pesan: string) => {
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error(pesan)
}
const TAK_BERHAK = 'Tidak tersimpan: hanya Pengawas atau Team Leader proyek ini yang bisa mengatur galeri.'

export async function buatGrup(proyekId: string, nama: string): Promise<string> {
  const r = await supabase.from('foto_grup').insert({ proyek_id: proyekId, nama: nama.trim().slice(0, 60) }).select('id')
  cek(r, TAK_BERHAK)
  return (r.data as { id: string }[])[0].id
}
export async function hapusGrup(id: string) {
  cek(await supabase.from('foto_grup').delete().eq('id', id).select('id'), TAK_BERHAK)
}
export async function masukGrup(proyekId: string, grupId: string, fotoIds: string[]) {
  const r = await supabase.from('foto_grup_isi').upsert(fotoIds.map((foto_id) => ({ grup_id: grupId, foto_id, proyek_id: proyekId })), { onConflict: 'grup_id,foto_id' }).select('foto_id')
  cek(r, TAK_BERHAK)
}
export async function keluarGrup(grupId: string, fotoIds: string[]) {
  cek(await supabase.from('foto_grup_isi').delete().eq('grup_id', grupId).in('foto_id', fotoIds).select('foto_id'), TAK_BERHAK)
}
/** Pindah foto ke laporan harian tanggal tertentu; null = kembali ke tanggal foto diambil. */
export async function aturTanggalLaporan(fotoIds: string[], tanggal: string | null) {
  cek(await supabase.from('foto').update({ tanggal_laporan: tanggal }).in('id', fotoIds).select('id'), TAK_BERHAK)
}
/** Tandai foto sebagai bukti backup data item RAB (ruang ikut item). */
export async function aturItemFoto(fotoIds: string[], rabItemId: string, menuId: string) {
  cek(await supabase.from('foto').update({ rab_item_id: rabItemId, menu_id: menuId }).in('id', fotoIds).select('id'), TAK_BERHAK)
}
