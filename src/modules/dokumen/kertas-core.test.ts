import { cariMuat, cssKakiHalaman, kodeKertas, skalaMuat, teksCss } from './kertas-core'

test('kode kertas mengikuti arah dokumen, kecuali arahnya dipilih', () => {
  expect(kodeKertas('portrait')).toBe('a4p')
  expect(kodeKertas('landscape', 'f4')).toBe('f4l')
  expect(kodeKertas('landscape', 'f4', 'p')).toBe('f4p')
})

test('muat halaman: kelebihan sedikit dikecilkan, kelebihan banyak dibiarkan', () => {
  expect(skalaMuat(900, 1000)).toBe(1)
  expect(skalaMuat(1100, 1000)).toBeCloseTo(0.89, 3)
  expect(skalaMuat(1500, 1000)).toBe(1)
  expect(skalaMuat(2200, 1000)).toBeCloseTo(0.863, 3)
  expect(skalaMuat(2500, 1000)).toBe(1)
  expect(skalaMuat(500, 0)).toBe(1)
})

test('kaki halaman: nomor halaman, dan nama sekolah tidak bisa merusak CSS', () => {
  expect(teksCss('SD "A"\\</style>')).toBe('"SD \\22 A\\22 \\5c \\3c /style>"')
  expect(cssKakiHalaman('SDN 1')).toContain('@page f4l { @bottom-left { content: "SDN 1"')
  expect(cssKakiHalaman('SDN 1')).toContain('"Hal. " counter(page) " dari " counter(pages)')
})

test('muat halaman diukur ulang: grafik yang ikut melebar butuh pengecil lebih kuat', () => {
  // 600 tetap + 500 melebar mengikuti 1/skala
  const z = cariMuat((s) => 600 + 500 / s, 1000)
  expect(z).toBeLessThan(0.89)
  expect((600 + 500 / z) * z).toBeLessThanOrEqual(985)
  expect(cariMuat(() => 900, 1000)).toBe(1)
  expect(cariMuat((s) => 1100 / s, 1000)).toBe(1)
})
