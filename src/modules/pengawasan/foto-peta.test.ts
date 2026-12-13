import { titikFoto } from './foto-peta'

test('titik peta hanya foto bertitik GPS sah; batas peta melingkupi semua titik', () => {
  const r = titikFoto([
    { id: 'a', lat: -6.57, lng: 106.8, tahap: 'nol', menu_id: null, keterangan: '', path_thumb: 'a', diambil_pada: '2026-08-05T09:00:00Z' },
    { id: 'b', lat: null, lng: null, tahap: 'nol', menu_id: null, keterangan: '', path_thumb: 'b', diambil_pada: null },
    { id: 'c', lat: -6.58, lng: 106.81, tahap: 'seratus', menu_id: 'm1', keterangan: '', path_thumb: 'c', diambil_pada: null },
    { id: 'd', lat: 0, lng: 0, tahap: 'nol', menu_id: null, keterangan: '', path_thumb: 'd', diambil_pada: null },
  ])
  expect(r.titik.map((t) => t.id)).toEqual(['a', 'c'])
  expect(r.batas).toEqual([[-6.58, 106.8], [-6.57, 106.81]])
  expect(r.tanpaLokasi).toBe(2)
})
