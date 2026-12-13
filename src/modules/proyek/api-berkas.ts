// Logo kop surat dan tanda tangan pejabat: berkas privat di bucket 'berkas', path disimpan di baris proyek / pejabat.
import { useQuery } from '@tanstack/react-query'
import type { PeranPejabat } from '../../lib/db-types'
import { supabase } from '../../lib/supabase'
import { cekBerkasGambar, pathBerkas } from './proyek-core'

const BUCKET = 'berkas'
const cek = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message) }

async function unggah(proyekId: string, jenis: 'logo' | `ttd-${PeranPejabat}`, f: File): Promise<string> {
  const galat = cekBerkasGambar(f)
  if (galat) throw new Error(galat)
  const path = pathBerkas(proyekId, jenis, f.type)
  cek(await supabase.storage.from(BUCKET).upload(path, f, { contentType: f.type }))
  return path
}

/** Berkas lama dibuang setelah baris menunjuk berkas baru; gagal hapus tidak menggagalkan penggantian. */
async function buangLama(lama: string | null | undefined) {
  if (lama) await supabase.storage.from(BUCKET).remove([lama])
}

export async function gantiLogo(proyekId: string, f: File | null, lama?: string | null) {
  const path = f ? await unggah(proyekId, 'logo', f) : null
  const r = await supabase.from('proyek').update({ logo_path: path }).eq('id', proyekId).select('id')
  if (r.error || !r.data?.length) {
    if (path) await buangLama(path)
    throw new Error(r.error?.message ?? 'Hanya Team Leader yang bisa mengubah kop.')
  }
  await buangLama(lama)
}

export async function gantiTtd(proyekId: string, peran: PeranPejabat, f: File | null, lama?: string | null) {
  const path = f ? await unggah(proyekId, `ttd-${peran}`, f) : null
  const r = await supabase.from('pejabat_proyek').update({ ttd_path: path }).eq('proyek_id', proyekId).eq('peran', peran).select('id')
  if (r.error || !r.data?.length) {
    if (path) await buangLama(path)
    throw new Error(r.error?.message ?? 'Simpan data pejabat dulu sebelum mengunggah tanda tangan.')
  }
  await buangLama(lama)
}

export async function simpanKop(proyekId: string, k: { kop_instansi: string; telepon: string; email: string }) {
  const r = await supabase.from('proyek').update({
    kop_instansi: k.kop_instansi.trim() || null, telepon: k.telepon.trim() || null, email: k.email.trim() || null,
  }).eq('id', proyekId).select('id')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error('Hanya Team Leader yang bisa mengubah kop.')
}

/** URL bertanda tangan (berlaku 1 jam) untuk menampilkan gambar privat di layar dan cetakan. */
export function useUrlBerkas(path: string | null | undefined) {
  return useQuery({
    queryKey: ['berkas', path],
    enabled: !!path,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 3600)
      if (error) throw new Error(error.message)
      return data.signedUrl
    },
  })
}
