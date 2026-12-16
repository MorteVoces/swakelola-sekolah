import { bacaAngka } from './angka-ketik'

test('angka yang diketik: koma & titik tunggal desimal (keypad HP), banyak titik = ribuan, kosong & salah dibedakan', () => {
  expect(bacaAngka('2,5')).toEqual({ nilai: 2.5, salah: false })
  expect(bacaAngka('2.5')).toEqual({ nilai: 2.5, salah: false })
  expect(bacaAngka('0.125')).toEqual({ nilai: 0.125, salah: false })
  expect(bacaAngka('12.375')).toEqual({ nilai: 12.375, salah: false })
  expect(bacaAngka('1.234,5')).toEqual({ nilai: 1234.5, salah: false })
  expect(bacaAngka('1.000.000')).toEqual({ nilai: 1_000_000, salah: false })
  expect(bacaAngka(' 40 ')).toEqual({ nilai: 40, salah: false })
  expect(bacaAngka('')).toEqual({ nilai: null, salah: false })
  expect(bacaAngka('2,5x')).toEqual({ nilai: null, salah: true })
  expect(bacaAngka('1,23456')).toEqual({ nilai: 1.2346, salah: false })
})
