import type { AhspLengkap } from './api-pustaka'
import { cocokAhsp, saranDariUraian } from './cari-analisa-core'

const A = [['A.4.1', 'Pasang rangka atap baja ringan'], ['A.4.4', 'Pasang plafon gypsum'], ['PLF-0001', 'Pasang plafon GRC']]
  .map(([kode, uraian], i) => ({ id: String(i), kode, uraian })) as unknown as AhspLengkap[]
const kode = (x: AhspLengkap[]) => x.map((a) => a.kode)

test('mencari: semua kata harus ada di kode atau uraian; minimal dua huruf', () => {
  expect(kode(cocokAhsp(A, 'plafon pasang'))).toEqual(['A.4.4', 'PLF-0001'])
  expect(kode(cocokAhsp(A, 'plf'))).toEqual(['PLF-0001'])
  expect(cocokAhsp(A, 'p')).toEqual([])
  expect(kode(cocokAhsp(A, 'pasang', 1))).toEqual(['A.4.1'])
})

test('saran dari uraian: yang paling banyak kata cocoknya lebih dulu; satu kata umum saja tidak cukup', () => {
  expect(kode(saranDariUraian(A, 'Pasang plafon GRC ruang kelas'))).toEqual(['PLF-0001', 'A.4.4'])
  expect(saranDariUraian(A, 'Pasang keramik lantai')).toEqual([])
  expect(kode(saranDariUraian(A, 'Plafon'))).toEqual(['A.4.4', 'PLF-0001'])
  expect(saranDariUraian(A, '')).toEqual([])
})
