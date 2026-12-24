import { hitungRab, type BarisRab, type Komponen } from './ahsp-core'
import { desDb, formatDesTetap } from './desimal'
import { bacaPersenTkdn, hitungTkdn, tkdnAnalisa } from './tkdn-core'

const k = (nama: string, koef: string, harga: number, tkdn: string | null): Komponen =>
  ({ sumber_daya_id: nama, kode: nama, nama, jenis: 'bahan', satuan: 'kg', koefisien: desDb(koef)!, harga: BigInt(harga), tkdn: tkdn === null ? null : desDb(tkdn) })
const b = (id: string, menu_id: string, o: Partial<BarisRab>): BarisRab => ({ id, menu_id, uraian: id, satuan: 'm2', volume: desDb('2')!, harga_manual: null, komponen: [], ...o })
const p = (x: bigint | null) => (x === null ? null : formatDesTetap(x, 2, 2))

test('persen analisa ditimbang harga tiap komponen', () => {
  // 500 × 66,44% = 332,20 seperti contoh di Excel tim
  expect(p(tkdnAnalisa([k('Paku', '1', 500, '66.44')]).persen)).toBe('66,44')
  expect(p(tkdnAnalisa([k('Upah', '1', 75_000, '100'), k('Besi', '1', 25_000, '40')]).persen)).toBe('85,00')
})

test('kosong berarti belum diisi, bukan 0%', () => {
  expect(tkdnAnalisa([k('Cat', '1', 100, null)])).toEqual({ persen: null, kurang: ['Cat'] })
  expect(tkdnAnalisa([k('Cat', '1', 100, '0')])).toEqual({ persen: 0n, kurang: [] })
  const sebagian = tkdnAnalisa([k('Cat', '1', 100, null), k('Upah', '1', 100, '100')])
  expect([p(sebagian.persen), sebagian.kurang]).toEqual(['50,00', ['Cat']])
  // Bahan tanpa harga atau gratis tidak menahan hitungan
  expect(tkdnAnalisa([k('Air', '1', 0, null), k('Upah', '1', 100, '100')]).kurang).toEqual([])
})

test('item, bangunan, dan total; harga RAB tidak berubah', () => {
  const baris = [
    b('Beton', 'm1', { komponen: [k('Semen', '1', 1000, '80')] }),
    b('Papan nama', 'm1', { harga_manual: 500n, volume: desDb('1')!, tkdn: desDb('100') }),
    b('Biaya K3', 'm2', { harga_manual: 1000n, volume: desDb('1')! }),
  ]
  const hasil = hitungRab(baris)
  const t = hitungTkdn(baris, hasil)
  expect([t.item.get('Beton')!.nilai, t.item.get('Papan nama')!.nilai, t.item.get('Biaya K3')!.nilai]).toEqual([1600n, 500n, null])
  expect([p(t.perMenu.get('m1')!.persen), t.perMenu.get('m1')!.nilai]).toEqual(['84,00', 2100n])
  expect(t.perMenu.get('m2')).toEqual({ persen: null, nilai: null, kurang: ['Biaya K3'] })
  expect([p(t.total.persen), t.total.nilai, t.total.kurang]).toEqual(['60,00', 2100n, ['Biaya K3']])
  expect(hasil.total).toBe(3500n)
})

test('persen yang diketik', () => {
  expect(['66,44', '66.44%', '100', '0', ''].map(bacaPersenTkdn)).toEqual(['66.44', '66.44', '100', '0', null])
  expect(['101', '-1', 'abc'].map(bacaPersenTkdn)).toEqual([undefined, undefined, undefined])
})
