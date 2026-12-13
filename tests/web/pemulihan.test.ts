// Pemulihan saat versi lama aplikasi tertahan di cache: aset /assets yang hilang harus 404 (bukan index.html),
// dan bila skrip utama gagal dimuat, service worker & cache dibersihkan lalu halaman dimuat ulang sekali.
import { existsSync, readFileSync } from 'node:fs'
import { vi } from 'vitest'

test('Netlify: aset /assets yang tidak ada dijawab 404 sebelum aturan SPA, supaya service worker tidak menyimpan HTML sebagai JS', () => {
  const baris = readFileSync('public/_redirects', 'utf8').split('\n').map((x) => x.trim()).filter(Boolean)
  const aset = baris.findIndex((x) => /^\/assets\/\*\s+\S+\s+404$/.test(x))
  const spa = baris.findIndex((x) => /^\/\*\s+\/index\.html\s+200$/.test(x))
  expect(aset).toBeGreaterThanOrEqual(0)
  expect(aset).toBeLessThan(spa)
})

test('Cloudflare Pages: tidak ada 404.html di akar (itu mematikan fallback SPA); halaman aset hilang yang dirujuk ada', () => {
  expect(existsSync('public/404.html')).toBe(false)
  const aturan = readFileSync('public/_redirects', 'utf8').split('\n').find((x) => x.trim().startsWith('/assets/*'))!
  const tujuan = aturan.trim().split(/\s+/)[1]
  expect(existsSync(`public${tujuan}`)).toBe(true)
})

test('index.html: skrip utama gagal dimuat → service worker dicabut, cache dihapus, muat ulang sekali saja', async () => {
  const html = readFileSync('index.html', 'utf8')
  const kode = html.match(/<script>([\s\S]*?)<\/script>/)![1]
  const unregister = vi.fn().mockResolvedValue(true)
  const hapus = vi.fn().mockResolvedValue(true)
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistrations: () => Promise.resolve([{ unregister }]) } })
  Object.defineProperty(window, 'caches', { configurable: true, value: { keys: () => Promise.resolve(['workbox-precache']), delete: hapus } })
  const reload = vi.fn()
  Object.defineProperty(window, 'location', { configurable: true, value: { ...window.location, reload } })
  sessionStorage.clear()
  new Function(kode)()
  const s = document.createElement('script')
  s.src = 'https://contoh.test/assets/index-lama.js'
  document.head.appendChild(s)
  s.dispatchEvent(new Event('error'))
  await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  expect(unregister).toHaveBeenCalled()
  expect(hapus).toHaveBeenCalledWith('workbox-precache')
  // gagal lagi setelah dimuat ulang: tidak berputar terus
  s.dispatchEvent(new Event('error'))
  await new Promise((r) => setTimeout(r, 20))
  expect(reload).toHaveBeenCalledTimes(1)
})

function pasangPemulihan(online = true) {
  const html = readFileSync('index.html', 'utf8')
  const kode = html.match(/<script>([\s\S]*?)<\/script>/)![1]
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistrations: () => Promise.resolve([]) } })
  Object.defineProperty(window, 'caches', { configurable: true, value: { keys: () => Promise.resolve([]), delete: vi.fn() } })
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: online })
  const reload = vi.fn()
  Object.defineProperty(window, 'location', { configurable: true, value: { ...window.location, reload } })
  sessionStorage.clear()
  new Function(kode)()
  return reload
}

test('potongan kode yang dimuat belakangan (peta, Excel) gagal dimuat → pemulihan yang sama, tidak layar kosong', async () => {
  const reload = pasangPemulihan()
  const e = new Event('vite:preloadError', { cancelable: true })
  window.dispatchEvent(e)
  await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  expect(e.defaultPrevented).toBe(true)
})

test('sedang offline: cache tidak dihapus dan halaman tidak dimuat ulang (aplikasi tetap jalan dari cache)', async () => {
  const reload = pasangPemulihan(false)
  window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }))
  await new Promise((r) => setTimeout(r, 20))
  expect(reload).not.toHaveBeenCalled()
})
