import { useQuery } from '@tanstack/react-query'
import { useSesi } from '../../auth/useSesi'
import { supabase } from '../../lib/supabase'
import type { Jabatan } from '../../lib/db-types'
import { usePenugasan } from './api'

/** Jabatan pengguna yang sedang login di proyek tertentu. */
export function useJabatan(proyekId: string): Jabatan[] {
  const { pengguna } = useSesi()
  const q = usePenugasan(proyekId)
  if (!pengguna || !q.data) return []
  return q.data.filter((t) => t.pengguna_id === pengguna.id).map((t) => t.jabatan)
}

/** Jabatan pengguna yang login per proyek (proyek → jabatan), untuk "Sekolah saya". */
export function usePenugasanSaya(): Map<string, Jabatan[]> {
  const { pengguna } = useSesi()
  const q = useQuery({
    queryKey: ['penugasan', 'saya', 'per-proyek', pengguna?.id],
    enabled: !!pengguna,
    queryFn: async () => {
      const { data, error } = await supabase.from('penugasan').select('proyek_id, jabatan').eq('pengguna_id', pengguna!.id)
      if (error) throw new Error(error.message)
      return data as { proyek_id: string; jabatan: Jabatan }[]
    },
  })
  const peta = new Map<string, Jabatan[]>()
  for (const r of q.data ?? []) peta.set(r.proyek_id, [...(peta.get(r.proyek_id) ?? []), r.jabatan])
  return peta
}
