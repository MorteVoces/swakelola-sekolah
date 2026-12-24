import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { ToastProvider } from './layout/Toast'
import { QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { SesiProvider } from './auth/useSesi'
import { buatQueryClient, pasangSimpanOffline } from './lib/simpan-offline'
import { HalamanGalat } from './layout/HalamanGalat'
import { PenjagaPindah } from './layout/PenjagaPindah'
import { WadahTanya } from './layout/Tanya'
import { bacaTema, terapkanTema } from './layout/tema'
import { BannerVersiBaru } from './layout/BannerVersiBaru'
import './styles/app.css'

terapkanTema(bacaTema())
// Aplikasi berhasil dimuat: izinkan pemulihan otomatis lagi bila nanti versi lama tertahan di cache (lihat index.html)
try { sessionStorage.removeItem('pulih-sw') } catch { /* mode privat */ }

const queryClient = buatQueryClient()
// Proyek, jabatan, dan menu RAB tetap tersedia saat aplikasi dibuka tanpa sinyal (foto bisa diambil offline).
pasangSimpanOffline(queryClient, window.localStorage)

// Router data dipakai supaya perpindahan halaman bisa ditahan saat ada isian yang belum disimpan (useBlocker).
const router = createBrowserRouter([{ path: '*', element: <ToastProvider><PenjagaPindah /><App /></ToastProvider>, errorElement: <HalamanGalat /> }])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SesiProvider>
        <RouterProvider router={router} />
        <WadahTanya />
        <BannerVersiBaru />
      </SesiProvider>
    </QueryClientProvider>
  </StrictMode>,
)
