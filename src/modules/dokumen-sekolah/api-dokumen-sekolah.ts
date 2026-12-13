// Nomor & tanggal dokumen administrasi sekolah (diurus Admin/TL).
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'

export type JenisDokSekolah = 'pendahuluan' | 'kemajuan' | 'bast_p2sp' | 'bast_dinas'
export interface DokSekolah { jenis: JenisDokSekolah; nomor: string; tanggal: string | null }

export const useDokumenSekolah = (proyekId: string) =>
  useQuery({
    queryKey: ['dokumen-sekolah', proyekId],
    queryFn: async () => {
      const r = await supabase.from('dokumen_sekolah').select('jenis, nomor, tanggal').eq('proyek_id', proyekId)
      if (r.error) throw new Error(r.error.message)
      return new Map((r.data as DokSekolah[]).map((d) => [d.jenis, d]))
    },
  })

export async function simpanDokumenSekolah(proyekId: string, d: DokSekolah) {
  const r = await supabase.from('dokumen_sekolah')
    .upsert({ proyek_id: proyekId, jenis: d.jenis, nomor: d.nomor.trim(), tanggal: d.tanggal || null }, { onConflict: 'proyek_id,jenis' })
    .select('jenis')
  if (r.error) throw new Error(r.error.message)
  if (!r.data?.length) throw new Error('Tidak tersimpan: hanya Admin atau Team Leader yang bisa mengisi dokumen sekolah.')
}
