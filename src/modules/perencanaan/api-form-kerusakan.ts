// Formulir penilaian kerusakan per lantai (tabel kerusakan_lantai) dan sketsa denahnya (bucket privat 'berkas').
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { siapkanFoto } from '../pengawasan/kompres'
import type { IsianForm } from './form-kerusakan-core'

export interface IdentitasForm { nama_bangunan?: string; nup?: string; koordinat?: string; luas?: number; jumlah_lantai?: number; petugas?: string }
export interface NilaiForm { tanggal_survei: string; identitas: IdentitasForm; isian: IsianForm; sketsa_path: string | null }
export interface FormKerusakan extends NilaiForm { id: string; proyek_id: string; menu_id: string; lantai: number }

const TOLAK = 'Hanya Perencana atau Team Leader yang bisa mengubah analisis kerusakan.'
const BUCKET = 'berkas'

export async function ambilFormKerusakan(proyekId: string): Promise<FormKerusakan[]> {
  const r = await supabase.from('kerusakan_lantai').select('id, proyek_id, menu_id, lantai, tanggal_survei, identitas, isian, sketsa_path').eq('proyek_id', proyekId).order('menu_id').order('lantai')
  if (r.error) throw new Error(r.error.message)
  return (r.data ?? []) as FormKerusakan[]
}
export const kunciForm = (proyekId: string) => ['kerusakan-lantai', proyekId]
export const useFormKerusakan = (proyekId: string) => useQuery({ queryKey: kunciForm(proyekId), queryFn: () => ambilFormKerusakan(proyekId) })

/** Satu formulir per lantai tiap bangunan: simpan ulang memperbarui formulir lantai itu. */
export async function simpanFormKerusakan(k: { proyek_id: string; menu_id: string; lantai: number }, v: NilaiForm) {
  const r = await supabase.from('kerusakan_lantai').upsert({ ...k, ...v }, { onConflict: 'menu_id,lantai' }).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error(TOLAK)
}

export async function hapusFormKerusakan(f: Pick<FormKerusakan, 'id' | 'sketsa_path'>) {
  const r = await supabase.from('kerusakan_lantai').delete().eq('id', f.id).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error(TOLAK)
  if (f.sketsa_path) await hapusSketsa(f.sketsa_path)
}

/** Foto atau gambar sketsa dikecilkan dulu (1600 px). Mengembalikan path; barisnya disimpan pemanggil. */
export async function unggahSketsa(proyekId: string, f: File): Promise<string> {
  const { penuh } = await siapkanFoto(f)
  const path = `${proyekId}/sketsa-${crypto.randomUUID()}.${penuh.type === 'image/webp' ? 'webp' : 'jpg'}`
  const r = await supabase.storage.from(BUCKET).upload(path, penuh, { contentType: penuh.type })
  if (r.error) throw new Error(r.error.message)
  return path
}
export const hapusSketsa = async (path: string) => { await supabase.storage.from(BUCKET).remove([path]) }
