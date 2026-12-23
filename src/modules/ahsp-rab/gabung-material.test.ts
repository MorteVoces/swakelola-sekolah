// Penggabungan material: urutan kerja ke server dan koefisien yang dijumlah.
import { vi, type Mock } from 'vitest'
import { supabase } from '../../lib/supabase'
import { gabungSumberDaya, gantiKomponen, hapusSumberDaya } from './api-pustaka'

vi.mock('../../lib/supabase', () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }))

let jejak: string[]
let galatAhsp: { message: string } | null
beforeEach(() => {
  jejak = []
  galatAhsp = null
  const HARGA = [
    { sumber_daya_id: 'a', daerah: 'Bogor', tahun: 2026, harga: 10 }, { sumber_daya_id: 'a', daerah: 'Depok', tahun: 2026, harga: 20 }, { sumber_daya_id: 'b', daerah: 'Bogor', tahun: 2026, harga: 11 }]
  const AHSP = [
    { id: 'x', pustaka_id: 'p', kode: 'K1', uraian: 'U', satuan: 'm2', komponen: [{ sumber_daya_id: 'a', koefisien: 1.125 }, { sumber_daya_id: 'b', koefisien: '0.5' }] },
    { id: 'y', pustaka_id: 'p', kode: 'K2', uraian: 'U', satuan: 'm2', komponen: [{ sumber_daya_id: 'b', koefisien: 1 }] }]
  ;(supabase.from as Mock).mockImplementation((t: string) => ({
    select: () => t === 'harga_dasar' ? { in: async () => ({ data: HARGA, error: null }) }
      : { order: () => ({ order: () => ({ range: async (dari: number) => ({ data: dari ? [] : AHSP, error: null }) }) }) },
    insert: async (d: unknown) => { jejak.push(`harga ${JSON.stringify(d)}`); return { data: null, error: null } },
    delete: () => ({ eq: (_: string, id: string) => ({ select: async () => { jejak.push(`hapus ${id}`); return { data: [{ id }], error: null } } }) }),
  }))
  ;(supabase.rpc as Mock).mockImplementation(async (_: string, d: unknown) => { jejak.push(`ahsp ${JSON.stringify(d)}`); return { data: 1, error: galatAhsp } })
})

test('harga yang belum ada disalin, hanya analisa pemakai yang diubah, asal dihapus terakhir', async () => {
  await gabungSumberDaya('a', 'b')
  expect(jejak).toEqual([
    'harga [{"sumber_daya_id":"b","daerah":"Depok","tahun":2026,"harga":20}]',
    'ahsp {"p_pustaka":"p","p":[{"kode":"K1","uraian":"U","satuan":"m2","komponen":[{"sumber_daya_id":"b","koefisien":"1.625"}]}]}',
    'hapus a',
  ])
})

test('analisa gagal beralih: asal tidak dihapus', async () => {
  galatAhsp = { message: 'gagal' }
  await expect(gabungSumberDaya('a', 'b')).rejects.toThrow('gagal')
  expect(jejak.some((j) => j.startsWith('hapus'))).toBe(false)
})

test('komponen lain tetap', () => {
  expect(gantiKomponen([{ sumber_daya_id: 'a', koefisien: '2' }, { sumber_daya_id: 'c', koefisien: 0.25 }], 'a', 'b')).toEqual([{ sumber_daya_id: 'b', koefisien: '2' }, { sumber_daya_id: 'c', koefisien: '0.25' }])
})

test('hapus yang masih dipakai: pesan jelas', async () => {
  ;(supabase.from as Mock).mockReturnValue({ delete: () => ({ eq: () => ({ select: async () => ({ data: null, error: { code: '23503', message: 'violates' } }) }) }) })
  await expect(hapusSumberDaya('a')).rejects.toThrow('masih dipakai di analisa')
})
