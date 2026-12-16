import { bukuMaterial, nomorBpbBerikut } from './logistik-core'

const m = (o: Partial<{ id: string; tanggal: string; nama: string; satuan: string; jenis: 'masuk' | 'keluar'; volume: number; keterangan: string; nomor_bpb: string }>) =>
  ({ id: 'x', tanggal: '2026-08-01', nama: 'Semen', satuan: 'zak', jenis: 'masuk' as const, volume: 1, keterangan: '', nomor_bpb: '', ...o })

test('buku material per jenis: baris urut tanggal, masuk/keluar terpisah, sisa berjalan & total; nama beda huruf besar disatukan', () => {
  const b = bukuMaterial([
    m({ id: 'c', tanggal: '2026-08-05', nama: 'semen', jenis: 'keluar', volume: 15, keterangan: 'Pondasi' }),
    m({ id: 'a', tanggal: '2026-08-01', volume: 40, nomor_bpb: '1' }),
    m({ id: 'b', tanggal: '2026-08-03', nama: 'Pasir', satuan: 'm3', volume: 4, nomor_bpb: '2' }),
    m({ id: 'd', tanggal: '2026-08-06', volume: 10, nomor_bpb: '3' }),
  ])
  expect(b.map((x) => x.nama)).toEqual(['Pasir', 'Semen'])
  const semen = b[1]
  expect(semen.baris.map((r) => [r.no, r.tanggal, r.nomor_bpb, r.masuk, r.keluar, r.sisa, r.keterangan])).toEqual([
    [1, '2026-08-01', '1', 40, null, 40, ''],
    [2, '2026-08-05', '', null, 15, 25, 'Pondasi'],
    [3, '2026-08-06', '3', 10, null, 35, ''],
  ])
  expect([semen.masuk, semen.keluar, semen.sisa, semen.satuan]).toEqual([50, 15, 35, 'zak'])
})

test('nomor BPB berikut = nomor terbesar + 1 (hanya angka di depan dihitung); mulai dari 1', () => {
  expect(nomorBpbBerikut([])).toBe('1')
  expect(nomorBpbBerikut([m({ nomor_bpb: '2' }), m({ nomor_bpb: '7/BPB' }), m({ jenis: 'keluar' })])).toBe('8')
})
