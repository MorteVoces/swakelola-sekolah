import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Revitalisasi Sekolah',
        short_name: 'Revit Sekolah',
        lang: 'id',
        display: 'standalone',
        start_url: '/',
        theme_color: '#5B6B00',
        background_color: '#EFEBD4',
        icons: [{ src: '/ikon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: { navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/assets\//], globPatterns: ['**/*.{js,css,html,svg,woff2}'], globIgnores: ['aset-hilang.html'], cleanupOutdatedCaches: true },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    globals: true,
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts', 'tests/web/**/*.test.tsx', 'supabase/functions/**/*.test.ts'],
  },
})
