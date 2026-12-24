import { rekapAlat, rekapBahan } from './rekap-bahan-core'

test('bahan dijumlah per nama dan satuan, huruf besar/kecil diabaikan', () => {
  expect(rekapBahan([
    { nama: 'Semen', satuan: 'zak', volume: 10.1, tanggal: '2026-08-04' },
    { nama: 'semen ', satuan: 'Zak', volume: 5.2, tanggal: '2026-08-05' },
    { nama: 'Semen', satuan: 'kg', volume: 3, tanggal: '2026-08-05' },
    { nama: 'Bata', satuan: 'bh', volume: 100, tanggal: '2026-08-05' },
  ])).toEqual([
    { nama: 'Bata', satuan: 'bh', volume: 100, hari: 1 },
    { nama: 'Semen', satuan: 'zak', volume: 15.3, hari: 2 },
    { nama: 'Semen', satuan: 'kg', volume: 3, hari: 1 },
  ])
})

test('alat: terbanyak dalam satu hari, bukan jumlah semua hari', () => {
  expect(rekapAlat([
    { nama: 'Molen', jumlah: 1, tanggal: '2026-08-04' }, { nama: 'molen', jumlah: 1, tanggal: '2026-08-04' }, { nama: 'Molen', jumlah: 1, tanggal: '2026-08-05' },
  ])).toEqual([{ nama: 'Molen', terbanyak: 2, hari: 2 }])
})
