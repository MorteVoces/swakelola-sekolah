import { kelompokItem, kelompokOtomatis, susunHierarki } from './kelompok-core'

test('kelompok otomatis dari uraian pekerjaan (urutan aturan menghindari salah tebak)', () => {
  expect(kelompokOtomatis('Papan nama proyek')).toBe('Pekerjaan persiapan')
  expect(kelompokOtomatis('Papan informasi kegiatan')).toBe('Pekerjaan persiapan')
  expect(kelompokOtomatis('Bongkaran plafon termasuk rangka kayu/hollow')).toBe('Pekerjaan bongkaran')
  expect(kelompokOtomatis('Pemasangan rangka atap pelana baja ringan (canai dingin) profil C75')).toBe('Pekerjaan atap')
  expect(kelompokOtomatis('Pemasangan talang ½ lingkaran D-15 cm seng plat BJLS 30')).toBe('Pekerjaan atap')
  expect(kelompokOtomatis('Pemasangan rangka plafon besi hollow 40.40')).toBe('Pekerjaan plafon')
  expect(kelompokOtomatis('Pengecatan tembok lama Interior')).toBe('Pekerjaan pengecatan')
  expect(kelompokOtomatis('Pemasangan lantai ubin granit uk. 40x40 cm')).toBe('Pekerjaan lantai')
  expect(kelompokOtomatis('Ring balok 15/20')).toBe('Pekerjaan beton')
  expect(kelompokOtomatis('Pemasangan plesteran 1SP : 4PP tebal 15 mm')).toBe('Pekerjaan dinding')
  expect(kelompokOtomatis('Meja dan kursi siswa')).toBe('Pekerjaan perabot')
  expect(kelompokOtomatis('Sesuatu yang lain')).toBe('Pekerjaan lain-lain')
})

test('kelompok tersimpan mengalahkan tebakan otomatis', () => {
  expect(kelompokItem({ uraian: 'Pengecatan kusen', kelompok: 'Pekerjaan kusen' })).toBe('Pekerjaan kusen')
  expect(kelompokItem({ uraian: 'Pengecatan kusen', kelompok: '  ' })).toBe('Pekerjaan pengecatan')
})

test('hierarki: menu → kelompok (romawi, urutan kemunculan) → item bernomor per kelompok', () => {
  const menu = [{ id: 'm2', urutan: 2, nama: 'Toilet' }, { id: 'm1', urutan: 1, nama: 'Kelas' }]
  const baris = [
    { id: 'a', menu_id: 'm1', urutan: 1, uraian: 'Bongkar plafon', kelompok: '' },
    { id: 'b', menu_id: 'm1', urutan: 2, uraian: 'Rangka atap baja ringan', kelompok: '' },
    { id: 'c', menu_id: 'm1', urutan: 3, uraian: 'Bongkar kusen', kelompok: '' },
    { id: 'd', menu_id: 'm2', urutan: 1, uraian: 'Kloset duduk', kelompok: '' },
  ]
  const h = susunHierarki(menu, baris)
  expect(h.map((x) => x.menu.id)).toEqual(['m1', 'm2'])
  expect(h[0].kelompok.map((k) => [k.nomor, k.nama, k.baris.map((b) => b.id)])).toEqual([
    ['I', 'Pekerjaan bongkaran', ['a', 'c']],
    ['II', 'Pekerjaan atap', ['b']],
  ])
  expect(h[1].kelompok[0]).toMatchObject({ nomor: 'I', nama: 'Pekerjaan sanitasi' })
})
