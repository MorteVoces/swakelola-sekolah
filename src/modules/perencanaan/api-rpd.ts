import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { PengaturanRpd, RpdMenu } from './perencanaan-core'

export interface DataRpd { pengaturan: PengaturanRpd | null; menu: RpdMenu[] }

export async function ambilRpd(proyekId: string): Promise<DataRpd> {
  const [a, m] = await Promise.all([
    supabase.from('rpd_pengaturan').select('persen_perencanaan, persen_pengawasan, persen_pengelolaan').eq('proyek_id', proyekId).maybeSingle(),
    supabase.from('rpd_menu').select('menu_id, volume, satuan, mebelair').eq('proyek_id', proyekId),
  ])
  if (a.error) throw new Error(a.error.message)
  if (m.error) throw new Error(m.error.message)
  const x = a.data as Record<string, unknown> | null
  return {
    pengaturan: x ? { persen_perencanaan: Number(x.persen_perencanaan), persen_pengawasan: Number(x.persen_pengawasan), persen_pengelolaan: Number(x.persen_pengelolaan) } : null,
    menu: ((m.data ?? []) as Record<string, unknown>[]).map((r) => ({
      menu_id: String(r.menu_id), volume: r.volume == null ? null : Number(r.volume), satuan: (r.satuan as string | null) ?? null, mebelair: Number(r.mebelair ?? 0),
    })),
  }
}

export const useRpd = (proyekId: string) => useQuery({ queryKey: ['rpd', proyekId], queryFn: () => ambilRpd(proyekId) })

/** Simpan persen biaya administrasi dan isian per menu sekaligus (Perencana atau TL). */
export async function simpanRpd(proyekId: string, d: { pengaturan: PengaturanRpd; menu: RpdMenu[] }) {
  const a = await supabase.from('rpd_pengaturan').upsert({ proyek_id: proyekId, ...d.pengaturan }, { onConflict: 'proyek_id' }).select('proyek_id')
  if (a.error) throw new Error(a.error.message)
  if (!a.data?.length) throw new Error('Hanya Perencana atau Team Leader yang bisa menyimpan RPD.')
  if (d.menu.length) {
    const m = await supabase.from('rpd_menu').upsert(d.menu.map((r) => ({
      proyek_id: proyekId, menu_id: r.menu_id, volume: r.volume, satuan: r.satuan || null, mebelair: Math.max(0, Math.round(r.mebelair)),
    })), { onConflict: 'menu_id' }).select('menu_id')
    if (m.error) throw new Error(m.error.message)
  }
}
