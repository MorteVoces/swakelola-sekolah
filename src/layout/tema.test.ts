import { readFileSync } from 'node:fs'
import { bacaPalet, bacaTema, PALET, pasangPalet, pasangTema, terapkanTema } from './tema'

beforeEach(() => localStorage.clear())

test('pilihan tema pengguna disimpan dan dipasang', () => {
  pasangTema('dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(bacaTema()).toBe('dark')
  pasangTema('light')
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(bacaTema()).toBe('light')
})

test('tanpa pilihan: mode terang seperti Rumpaka, walau HP/laptop memakai mode gelap; tema lama otomatis diabaikan', () => {
  window.matchMedia = ((q: string) => ({ matches: q.includes('dark'), media: q })) as unknown as typeof window.matchMedia
  localStorage.setItem('rs-tema', 'dark') // tersimpan otomatis oleh versi lama saat membuka aplikasi
  expect(bacaTema()).toBe('light')
})

test('memasang tema saat aplikasi dibuka tidak dianggap pilihan pengguna', () => {
  terapkanTema(bacaTema())
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.length).toBe(0)
})

test('palet: Biru bila belum memilih atau pilihan tak dikenal; pilihan disimpan dan tidak mengubah mode gelap', () => {
  expect(bacaPalet()).toBe('biru')
  localStorage.setItem('rs-palet-pilihan', 'ungu')
  expect(bacaPalet()).toBe('biru')
  pasangTema('dark')
  pasangPalet('everforest')
  expect(document.documentElement.dataset).toMatchObject({ theme: 'dark', palet: 'everforest' })
  expect(bacaPalet()).toBe('everforest')
  pasangTema('light')
  expect(document.documentElement.dataset).toMatchObject({ theme: 'light', palet: 'everforest' })
})

test('tiap palet mengisi token warna yang sama di mode terang dan gelap, jadi tidak ada warna yang bocor antar tema', () => {
  const css = readFileSync('src/styles/tokens.css', 'utf8')
  const token = (pemilih: string) => {
    const mulai = css.indexOf(`  ${pemilih} {`)
    expect(mulai, pemilih).toBeGreaterThan(-1)
    return [...css.slice(mulai, css.indexOf('}', mulai)).matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]).filter((k) => !/^--(radius|space|shadow|ruang)/.test(k)).sort()
  }
  const terang = token(':root, [data-palet="biru"]')
  const gelap = token('[data-theme="dark"], [data-theme="dark"] [data-palet="biru"]')
  expect(gelap).toEqual(terang)
  for (const { kunci } of PALET.filter((p) => p.kunci !== 'biru')) {
    expect(token(`[data-palet="${kunci}"]`).filter((k) => !/^--(dock|scrim)/.test(k)), kunci).toEqual(terang)
    expect(token(`[data-theme="dark"][data-palet="${kunci}"], [data-theme="dark"] [data-palet="${kunci}"]`), kunci).toEqual(terang)
  }
})
