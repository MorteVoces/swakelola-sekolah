import { vi } from 'vitest'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }))

import { ajukanRab, imporRab, kembalikanRab, simpanLembarRab, tarikRab } from './api-rab'
import { parseDes } from './desimal'

test('imporRab memanggil impor_rab sekali dengan volume teks baku dan harga angka', async () => {
  rpc.mockResolvedValue({ data: 2, error: null })
  await imporRab('p1', {
    menu: [{ kategori: 'rehabilitasi', nama: 'Kelas', jumlah: 2, satuan: 'Ruang' }],
    item: [
      { menuIndex: 0, kelompok: 'Pekerjaan dinding', kode_ahsp: 'A.1', uraian: 'Bata', satuan: 'm2', volume: parseDes('12,5')!, harga_manual: null },
      { menuIndex: 0, kelompok: '', kode_ahsp: null, uraian: 'Papan', satuan: 'set', volume: parseDes('1')!, harga_manual: 1200000n },
    ],
  })
  expect(rpc).toHaveBeenCalledTimes(1)
  const [nama, arg] = rpc.mock.calls[0]
  expect(nama).toBe('impor_rab')
  expect(arg.p).toBe('p1')
  expect(arg.data.item.map((i: { volume: string; harga_manual: number | null; kelompok: string }) => [i.volume, i.harga_manual, i.kelompok])).toEqual([['12.5', null, 'Pekerjaan dinding'], ['1', 1200000, '']])
})

test('imporRab meneruskan pesan galat database', async () => {
  rpc.mockResolvedValue({ data: null, error: { message: 'Kosongkan RAB dulu sebelum impor' } })
  await expect(imporRab('p1', { menu: [], item: [] })).rejects.toThrow('Kosongkan RAB dulu sebelum impor')
})

test('lembar RAB dan alur status memanggil fungsi database yang tepat', async () => {
  rpc.mockReset()
  rpc.mockResolvedValue({ data: null, error: null })
  const u = { menu: [], item: [{ id: 'i1', volume: '2.125' }], hapus_item: ['i2'], hapus_menu: [] }
  await simpanLembarRab('p1', u)
  await ajukanRab('p1', 1000)
  await tarikRab('p1')
  await kembalikanRab('p1', 'Cek volume')
  expect(rpc.mock.calls).toEqual([
    ['simpan_lembar_rab', { p: 'p1', data: u }],
    ['ajukan_rab', { p: 'p1', p_nilai: 1000 }],
    ['tarik_rab', { p: 'p1' }],
    ['kembalikan_rab', { p: 'p1', p_catatan: 'Cek volume' }],
  ])
})
