// Tulis kurva S rencana: jadwal per item (minggu + porsi), pengesahan, dan revisi oleh pengawas.
import { supabase } from '../../lib/supabase'
import type { JadwalBaru } from './api-pengawasan'

export type { JadwalBaru }

const cek = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}
const wajibBaris = (d: unknown[] | null, pesan = 'Tidak tersimpan: kurva S sudah disahkan atau Anda tidak berhak mengubahnya') => {
  if (!d || d.length === 0) throw new Error(pesan)
}
const baris = (proyekId: string, j: JadwalBaru) => ({
  proyek_id: proyekId, rab_item_id: j.rab_item_id,
  minggu_mulai: Math.min(...j.minggu), minggu_selesai: Math.max(...j.minggu),
  minggu: j.minggu, porsi: j.porsi,
})

export async function simpanJadwalItem(proyekId: string, j: JadwalBaru): Promise<void> {
  if (!j.minggu.length) throw new Error('Pilih minimal satu minggu')
  wajibBaris(cek(await supabase.from('jadwal_item').upsert(baris(proyekId, j)).select('rab_item_id')))
}

/** Ganti seluruh jadwal proyek: simpan semua yang diberikan, hapus jadwal item yang tidak ada di daftar. */
export async function simpanJadwalSemua(proyekId: string, js: JadwalBaru[]): Promise<void> {
  const isi = js.filter((j) => j.minggu.length)
  if (isi.length) wajibBaris(cek(await supabase.from('jadwal_item').upsert(isi.map((j) => baris(proyekId, j))).select('rab_item_id')))
  let q = supabase.from('jadwal_item').delete().eq('proyek_id', proyekId)
  if (isi.length) q = q.not('rab_item_id', 'in', `(${isi.map((j) => j.rab_item_id).join(',')})`)
  cek(await q.select('rab_item_id'))
}

export async function hapusJadwalItem(rabItemId: string): Promise<void> {
  cek(await supabase.from('jadwal_item').delete().eq('rab_item_id', rabItemId).select('rab_item_id'))
}

export async function sahkanJadwal(proyekId: string): Promise<void> {
  cek(await supabase.rpc('sahkan_jadwal', { p: proyekId }))
}
export async function bukaKunciJadwal(proyekId: string): Promise<void> {
  cek(await supabase.rpc('buka_kunci_jadwal', { p: proyekId }))
}

export async function ajukanRevisiJadwal(proyekId: string, alasan: string, isi: JadwalBaru[]): Promise<void> {
  if (!alasan.trim()) throw new Error('Tulis alasan revisi')
  wajibBaris(cek(await supabase.from('jadwal_revisi').insert({ proyek_id: proyekId, alasan: alasan.trim(), isi }).select('id')),
    'Revisi tidak terkirim: hanya pengawas atau Team Leader, dan kurva S harus sudah disahkan')
}
export async function setujuiRevisiJadwal(id: string): Promise<void> {
  cek(await supabase.rpc('setujui_revisi_jadwal', { r: id }))
}
export async function tolakRevisiJadwal(id: string): Promise<void> {
  cek(await supabase.rpc('tolak_revisi_jadwal', { r: id }))
}
