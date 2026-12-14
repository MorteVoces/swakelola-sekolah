import { bacaTema, pasangTema, terapkanTema } from './tema'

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
