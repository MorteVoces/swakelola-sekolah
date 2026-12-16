import { analisaTerpakai } from './analisa-core'
import { dataRabContoh } from './rab-uji'
import type { DataRab } from './api-rab'

test('analisa terpakai: satu per AHSP (bukan lumpsum), komponen per jenis dengan jumlah koef × harga, harga satuan = RAB', () => {
  const d = dataRabContoh({ lumpsum: true }) as unknown as DataRab
  const a = analisaTerpakai(d.item, d.komponen)
  expect(a).toHaveLength(1)
  expect(a[0]).toMatchObject({ ahsp_id: 'a1', uraian: 'Pasangan bata', satuan: 'm2', itemIds: ['i1'], hargaSatuan: 125_885n })
  expect(a[0].kelompok.map((k) => k.jenis)).toEqual(['upah', 'bahan'])
  const bata = a[0].kelompok.find((k) => k.jenis === 'bahan')!.baris.find((b) => b.kode === 'M.BATA')!
  expect(bata).toMatchObject({ satuan: expect.any(String), harga: 750n, jumlah: 52_500n })
  expect(a[0].kelompok.reduce((s, k) => s + k.subtotal, 0n)).toBeGreaterThan(0n)
})
