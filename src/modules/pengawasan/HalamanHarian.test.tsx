import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import { HalamanHarian } from './HalamanHarian'

vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u1', team_leader: false } }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: () => ['pengawas'] }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { proyek: { id: 'p1', nama_sekolah: 'SDN 1', tanggal_mulai: '2026-08-03' }, pejabat: [] } }) }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ data: { item: [] } }) }))
vi.mock('./api-pengawasan', async (asli) => ({ ...(await asli<object>()),
  usePengawasan: () => ({ isLoading: false, data: { harian: [], tenaga: [], alat: [], material: [], kegiatan: [], jadwal: [], mc0: null, mc0Item: [] } }) }))
vi.mock('./api-foto', () => ({ useFoto: () => ({ data: [] }), useUrlTanda: () => ({ data: new Map() }) }))

const tampil = (url: string) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[url]}><Routes><Route path="/proyek/:id/harian" element={<HalamanHarian />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
)

test('dibuka dari tombol + di dock (?isi=hari-ini): form laporan hari ini langsung terbuka', () => {
  tampil('/proyek/p1/harian?isi=hari-ini')
  expect(screen.queryByRole('button', { name: 'Isi laporan hari ini' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Simpan laporan' })).toBeInTheDocument()
})

test('dibuka biasa: daftar laporan dengan tombol isi laporan', () => {
  tampil('/proyek/p1/harian')
  expect(screen.getByRole('button', { name: 'Isi laporan hari ini' })).toBeInTheDocument()
})
