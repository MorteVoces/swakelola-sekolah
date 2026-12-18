import { vi } from 'vitest'
import { simpanJadwalSemua } from './api-jadwal'

const catat = vi.hoisted(() => ({ panggil: [] as { tabel: string; ops: [string, unknown[]][] }[], ada: [] as { rab_item_id: string }[] }))
vi.mock('../../lib/supabase', () => {
  const pembuat = (tabel: string) => {
    const rek = { tabel, ops: [] as [string, unknown[]][] }
    catat.panggil.push(rek)
    const b: Record<string, unknown> = {}
    for (const m of ['upsert', 'select', 'delete', 'eq', 'in', 'not']) b[m] = (...a: unknown[]) => { rek.ops.push([m, a]); return b }
    b.then = (ok: (r: unknown) => void) => {
      const hapus = rek.ops.some(([m]) => m === 'delete')
      const pilihSaja = !hapus && !rek.ops.some(([m]) => m === 'upsert')
      ok({ data: pilihSaja ? catat.ada : [{ rab_item_id: 'x' }], error: null })
    }
    return b
  }
  return { supabase: { from: pembuat } }
})

test('simpan seluruh jadwal: hapus item lama per kelompok kecil, tanpa daftar id raksasa di alamat', async () => {
  catat.panggil = []
  catat.ada = Array.from({ length: 300 }, (_, i) => ({ rab_item_id: `id-${i}` }))
  await simpanJadwalSemua('p1', [{ rab_item_id: 'id-0', minggu: [1], porsi: null }])
  expect(catat.panggil.flatMap((p) => p.ops).some(([m]) => m === 'not')).toBe(false)
  const hapus = catat.panggil.filter((p) => p.ops.some(([m]) => m === 'delete'))
  const dihapus = hapus.flatMap((p) => p.ops.filter(([m]) => m === 'in').flatMap(([, a]) => a[1] as string[]))
  expect(dihapus).toHaveLength(299)
  expect(dihapus).not.toContain('id-0')
  for (const p of hapus) expect((p.ops.find(([m]) => m === 'in')![1][1] as string[]).length).toBeLessThanOrEqual(100)
})
