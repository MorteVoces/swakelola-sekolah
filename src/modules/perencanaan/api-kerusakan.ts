import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { KomponenRusak } from './kerusakan-core'

/** Identitas bangunan pada kepala formulir PUPR. */
export interface IdentitasBangunan { nup?: string; luas?: number; jumlah_lantai?: number; koordinat?: string }
export interface Kerusakan { id?: string; proyek_id: string; menu_id: string; tanggal_survei: string; kondisi_eksisting: string; komponen: KomponenRusak[]; identitas?: IdentitasBangunan }

export async function ambilKerusakan(proyekId: string): Promise<Kerusakan[]> {
  const r = await supabase.from('kerusakan').select('*').eq('proyek_id', proyekId).order('menu_id')
  if (r.error) throw new Error(r.error.message)
  return (r.data ?? []) as Kerusakan[]
}

export const useKerusakan = (proyekId: string) => useQuery({ queryKey: ['kerusakan', proyekId], queryFn: () => ambilKerusakan(proyekId) })

/** Satu survei per ruang: simpan ulang memperbarui baris ruang itu. */
export async function simpanKerusakan(k: Kerusakan) {
  const r = await supabase.from('kerusakan').upsert({
    proyek_id: k.proyek_id, menu_id: k.menu_id, tanggal_survei: k.tanggal_survei, kondisi_eksisting: k.kondisi_eksisting, komponen: k.komponen, identitas: k.identitas ?? {},
  }, { onConflict: 'menu_id' }).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error('Hanya Perencana atau Team Leader yang bisa menyimpan analisis kerusakan.')
}
