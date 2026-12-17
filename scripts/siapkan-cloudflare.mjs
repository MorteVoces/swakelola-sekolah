// Penyesuaian hasil build untuk Cloudflare Pages (dijalankan setelah `vite build`):
// - _redirects gaya Netlify dibuang: Pages sudah menyajikan index.html untuk rute SPA bila tidak ada 404.html di akar,
//   dan aturan `/* /index.html 200` di Pages ikut menimpa berkas aset.
// - Aset ber-hash yang sudah tidak ada (setelah deploy baru) dijawab 404 lewat assets/404.html, bukan index.html,
//   supaya peramban/service worker tahu berkasnya hilang.
import { copyFileSync, existsSync, rmSync } from 'node:fs'

if (!existsSync('dist/index.html')) throw new Error('Jalankan `npm run build` dulu (dist/index.html tidak ada).')
rmSync('dist/_redirects', { force: true })
copyFileSync('dist/aset-hilang.html', 'dist/assets/404.html')
console.log('dist siap untuk Cloudflare Pages')
