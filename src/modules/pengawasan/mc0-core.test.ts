import { bedaMc0, ringkasMc0, selisihMc0 } from './mc0-core'

test('selisih hasil ukur terhadap RAB; koma desimal; kosong atau tak terbaca = null', () => {
  expect(selisihMc0(96, '97,2')).toBe(1.2)
  expect(selisihMc0(0.3, '0,1')).toBe(-0.2)
  expect(selisihMc0(1234.5, '1.234,5')).toBe(0)
  expect(selisihMc0(5, '')).toBeNull()
  expect(selisihMc0(5, '2x')).toBeNull()
})

test('ringkasan: bertambah, berkurang, sama, dan isian yang belum benar', () => {
  expect(ringkasMc0([{ volumeRab: 10, isian: '12' }, { volumeRab: 10, isian: '9,5' }, { volumeRab: 10, isian: '10' }, { volumeRab: 10, isian: 'x' }]))
    .toEqual({ bertambah: 1, berkurang: 1, sama: 1, salah: 1 })
  expect(bedaMc0(10, '10,0')).toBe(false)
  expect(bedaMc0(10, '')).toBe(true)
})
