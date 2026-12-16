// Repositori dokumen proyek (tabel berkas_proyek + bucket privat 'dokumen') dan foto eksterior bangunan.
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { pathBerkas, type FolderBerkas } from './berkas-core'

export interface BerkasProyek {
  id: string; proyek_id: string; folder: FolderBerkas; nama: string; path: string; jenis_mime: string
  ukuran_byte: number; keterangan: string; dibuat_oleh: string | null; dibuat_pada: string
}

export const useBerkas = (proyekId: string) => useQuery({
  queryKey: ['berkas-proyek', proyekId],
  queryFn: async () => {
    const r = await supabase.from('berkas_proyek').select('*').eq('proyek_id', proyekId).order('dibuat_pada', { ascending: false })
    if (r.error) throw new Error(r.error.message)
    return (r.data ?? []) as BerkasProyek[]
  },
})

/** Unggah ke storage lalu catat barisnya; bila pencatatan gagal, berkas storage dibuang lagi. */
export async function unggahBerkas(proyekId: string, file: File, folder: FolderBerkas, keterangan = '') {
  const path = pathBerkas(proyekId, crypto.randomUUID(), file.name)
  const u = await supabase.storage.from('dokumen').upload(path, file, { contentType: file.type || undefined })
  if (u.error) throw new Error(`${file.name}: ${u.error.message}`)
  const r = await supabase.from('berkas_proyek').insert({
    proyek_id: proyekId, folder, nama: file.name.slice(0, 200), path, jenis_mime: (file.type || '').slice(0, 120), ukuran_byte: file.size, keterangan,
  }).select('id')
  if (r.error || !r.data?.length) {
    await supabase.storage.from('dokumen').remove([path])
    throw new Error(`${file.name}: ${r.error?.message ?? 'tidak tersimpan'}`)
  }
}

export async function ubahBerkas(id: string, x: Partial<Pick<BerkasProyek, 'nama' | 'folder' | 'keterangan'>>) {
  const r = await supabase.from('berkas_proyek').update(x).eq('id', id).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error('Hanya pengunggah atau Team Leader yang bisa mengubah berkas ini.')
}

export async function hapusBerkasProyek(b: Pick<BerkasProyek, 'id' | 'path'>) {
  const r = await supabase.from('berkas_proyek').delete().eq('id', b.id).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error('Hanya pengunggah atau Team Leader yang bisa menghapus berkas ini.')
  const s = await supabase.storage.from('dokumen').remove([b.path])
  if (s.error) console.warn('Berkas tidak terhapus dari storage:', s.error.message)
}

/** URL unduhan sementara (5 menit) dengan nama asli berkas. */
export async function urlUnduh(b: Pick<BerkasProyek, 'path' | 'nama'>, unduh = true): Promise<string> {
  const r = await supabase.storage.from('dokumen').createSignedUrl(b.path, 300, unduh ? { download: b.nama } : undefined)
  if (r.error || !r.data?.signedUrl) throw new Error(r.error?.message ?? 'Tautan unduhan tidak bisa dibuat')
  return r.data.signedUrl
}

// ---- Foto eksterior bangunan ----

export type SisiEksterior = 'depan' | 'belakang' | 'kanan' | 'kiri'
export const SISI_EKSTERIOR: [SisiEksterior, string][] = [['depan', 'Tampak depan'], ['belakang', 'Tampak belakang'], ['kanan', 'Tampak kanan'], ['kiri', 'Tampak kiri']]

export const useFotoEksterior = (proyekId: string) => useQuery({
  queryKey: ['foto-eksterior', proyekId],
  queryFn: async () => {
    const r = await supabase.from('foto_eksterior').select('sisi, foto_id').eq('proyek_id', proyekId)
    if (r.error) throw new Error(r.error.message)
    return (r.data ?? []) as { sisi: SisiEksterior; foto_id: string }[]
  },
})

export async function pasangFotoEksterior(proyekId: string, sisi: SisiEksterior, fotoId: string | null) {
  const r = fotoId
    ? await supabase.from('foto_eksterior').upsert({ proyek_id: proyekId, sisi, foto_id: fotoId }, { onConflict: 'proyek_id,sisi' }).select('sisi')
    : await supabase.from('foto_eksterior').delete().eq('proyek_id', proyekId).eq('sisi', sisi).select('sisi')
  if (r.error) throw new Error(r.error.message)
  if (fotoId && !r.data?.length) throw new Error('Hanya Pengawas atau Team Leader yang bisa mengatur foto eksterior.')
}

// ---- Pembersihan (Team Leader) ----

/** Berkas di bucket dokumen yang tidak dirujuk baris berkas_proyek mana pun. */
export async function dokumenYatim(): Promise<string[]> {
  const { data, error } = await supabase.rpc('dokumen_yatim', { batas: 200 })
  if (error) throw new Error(error.message)
  return ((data ?? []) as { name: string }[]).map((x) => x.name)
}

export async function hapusDokumenStorage(paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += 100) {
    const r = await supabase.storage.from('dokumen').remove(paths.slice(i, i + 100))
    if (r.error) throw new Error(r.error.message)
  }
}
