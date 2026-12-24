// Tulis kurva S rencana: jadwal per item (minggu + porsi), pengesahan, dan revisi oleh pengawas.
import { supabase } from '../../lib/supabase'
import type { JadwalBaru } from './api-pengawasan'

export type { JadwalBaru }

const cek = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}
const wajibBaris = (d: unknown[] | null, pesan = 'Tidak tersimpan: kurva S sudah dikunci atau Anda tidak berhak mengubahnya') => {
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
  // Hapus jadwal item yang tidak ada di daftar: ambil yang ada dulu, lalu hapus per 100 id
  // (bukan "not in (semua id)" yang membuat alamat permintaan terlalu panjang untuk RAB besar).
  const pakai = new Set(isi.map((j) => j.rab_item_id))
  const ada = cek<{ rab_item_id: string }[]>(await supabase.from('jadwal_item').select('rab_item_id').eq('proyek_id', proyekId))
  const buang = ada.map((r) => r.rab_item_id).filter((id) => !pakai.has(id))
  for (let i = 0; i < buang.length; i += 100) {
    cek(await supabase.from('jadwal_item').delete().eq('proyek_id', proyekId).in('rab_item_id', buang.slice(i, i + 100)).select('rab_item_id'))
  }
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
    'Revisi tidak terkirim: hanya pengawas atau Team Leader, dan kurva S harus sudah dikunci')
}
export async function setujuiRevisiJadwal(id: string): Promise<void> {
  cek(await supabase.rpc('setujui_revisi_jadwal', { r: id }))
}
export async function tolakRevisiJadwal(id: string, catatan: string): Promise<void> {
  cek(await supabase.rpc('tolak_revisi_jadwal', { r: id, p_catatan: catatan }))
}

export async function tarikRevisiJadwal(id: string): Promise<void> {
  cek(await supabase.rpc('tarik_revisi_jadwal', { r: id }))
}

/** Jadwal proyek langsung dari server (untuk cek apakah orang lain mengubahnya sebelum menyimpan). */
export async function ambilJadwal(proyekId: string): Promise<JadwalBaru[]> {
  const d = cek<{ rab_item_id: string; minggu_mulai: number; minggu_selesai: number; minggu: number[] | null; porsi: (number | string)[] | null }[]>(
    await supabase.from('jadwal_item').select('rab_item_id, minggu_mulai, minggu_selesai, minggu, porsi').eq('proyek_id', proyekId))
  return d.map((j) => ({
    rab_item_id: j.rab_item_id,
    minggu: j.minggu?.length ? j.minggu : Array.from({ length: j.minggu_selesai - j.minggu_mulai + 1 }, (_, i) => j.minggu_mulai + i),
    porsi: j.porsi?.length ? j.porsi.map(Number) : null,
  }))
}
