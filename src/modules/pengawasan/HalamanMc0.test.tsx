import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { dataRabContoh } from '../ahsp-rab/rab-uji'
import * as api from './api-pengawasan'
import { HalamanMc0 } from './HalamanMc0'

vi.mock('./api-pengawasan', async (asli) => ({ ...(await asli<object>()), simpanMc0: vi.fn(),
  usePengawasan: () => ({ isLoading: false, data: { harian: [], tenaga: [], alat: [], material: [], kegiatan: [], jadwal: [], mc0: null, mc0Item: [] } }) }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ isLoading: false, data: dataRabContoh({ status: 'disahkan' }) }) }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { pejabat: [], proyek: { id: 'p1', nama_sekolah: 'SDN 1' } } }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: () => ['pengawas'] }))
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u', team_leader: false } }) }))

test('tombol simpan MC 0% nonaktif dan bertuliskan Menyimpan… selama proses', async () => {
  let selesai: () => void = () => undefined
  ;(api.simpanMc0 as Mock).mockReturnValue(new Promise<void>((r) => { selesai = r }))
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/mc0']}><Routes><Route path="/proyek/:id/mc0" element={<HalamanMc0 />} /></Routes></MemoryRouter></QueryClientProvider>)
  expect(screen.getByText(/^Digunakan untuk:/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Simpan MC 0%' }))
  expect(screen.getByRole('button', { name: 'Menyimpan…' })).toBeDisabled()
  selesai()
  expect(await screen.findByRole('button', { name: 'Simpan MC 0%' })).toBeEnabled()
})
