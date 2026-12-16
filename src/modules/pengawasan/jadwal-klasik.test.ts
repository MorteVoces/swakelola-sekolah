import { kolomBulan, susunJadwalKlasik } from './jadwal-klasik'

test('jadwal klasik: bobot item dibagi rata ke minggu terjadwal; rencana mingguan & kumulatif', () => {
  const j = susunJadwalKlasik({
    item: [{ id: 'a', bobot: 40 }, { id: 'b', bobot: 60 }, { id: 'c', bobot: 0 }],
    jadwal: [{ rab_item_id: 'a', minggu_mulai: 1, minggu_selesai: 2 }, { rab_item_id: 'b', minggu_mulai: 2, minggu_selesai: 4 }],
    nMinggu: 4,
  })
  expect(j.perItem.get('a')).toEqual([20, 20, null, null])
  expect(j.perItem.get('b')).toEqual([null, 20, 20, 20])
  expect(j.perItem.get('c')).toEqual([null, null, null, null])
  expect(j.mingguan).toEqual([20, 40, 20, 20])
  expect(j.kumulatif).toEqual([20, 60, 80, 100])
})

test('kolom bulan: minggu dikelompokkan menurut bulan tanggal mulai minggu', () => {
  expect(kolomBulan('2026-08-17', 5)).toEqual([{ label: 'Agustus 2026', span: 3 }, { label: 'September 2026', span: 2 }])
})
