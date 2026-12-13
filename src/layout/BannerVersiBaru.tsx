// Pemberitahuan versi baru aplikasi. Tanpa ini service worker bisa terus menyajikan versi lama walau halaman dimuat ulang.
// Tidak memuat ulang otomatis supaya isian form yang sedang diketik tidak hilang.
import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

const CEK_TIAP_MS = 30 * 60_000

export function BannerVersiBaru() {
  const { needRefresh: [perlu], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const cek = () => { if (navigator.onLine) void reg.update() }
      setInterval(cek, CEK_TIAP_MS)
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cek() })
    },
  })
  useEffect(() => { document.documentElement.dataset.versiBaru = perlu ? '1' : '' }, [perlu])
  if (!perlu) return null
  return (
    <div role="status" className="card fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 shadow-lg" style={{ maxWidth: 'calc(100vw - 2rem)' }}>
      <span className="text-sm">Versi baru aplikasi tersedia.</span>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => void updateServiceWorker(true)}>Perbarui sekarang</button>
    </div>
  )
}
