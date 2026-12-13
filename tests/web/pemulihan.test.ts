// Pemulihan saat versi lama aplikasi tertahan di cache: aset /assets yang hilang harus 404 (bukan index.html),
// dan bila skrip utama gagal dimuat, service worker & cache dibersihkan lalu halaman dimuat ulang sekali.
import { readFileSync } from 'node:fs'
import { vi } from 'vitest'

test('Netlify: aset /assets yang tidak ada dijawab 404 sebelum aturan SPA, supaya service worker tidak menyimpan HTML sebagai JS', () => {
  const baris = readFileSync('public/_redirects', 'utf8').split('\n').map((x) => x.trim()).filter(Boolean)
  const aset = baris.findIndex((x) => /^\/assets\/\*\s+\S+\s+404$/.test(x))
  const spa = baris.findIndex((x) => /^\/\*\s+\/index\.html\s+200$/.test(x))
  expect(aset).toBeGreaterThanOrEqual(0)
  expect(aset).toBeLessThan(spa)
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
