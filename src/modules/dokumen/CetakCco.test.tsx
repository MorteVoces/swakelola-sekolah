import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import type { Foto } from '../../lib/db-types'
import { useCco } from '../cco/api-cco'
import { HalamanCetakCco } from './CetakLanjutan'

const F = (n: number, ccoId?: string): Foto => ({
  id: `f${n}`, proyek_id: 'p1', menu_id: null, rab_item_id: null, tahap: 'progres', arah: null, keterangan: `Foto ${n}`, diambil_pada: null, tanggal_laporan: `2026-08-0${n}`,
  lat: null, lng: null, sumber: 'kamera', path: `p1/${n}.webp`, path_thumb: `p1/${n}-t.webp`, ukuran_byte: 1, dibuat_oleh: 'u', dibuat_pada: '2026-08-05T02:00:00Z',
  pakai: ccoId ? [{ id: `k${n}`, tanggal: null, rab_item_id: null, cco_id: ccoId }] : [],
})
const foto = [7, 6, 5, 4, 3, 2, 1].map((n) => F(n, 'c1')).concat(F(8), F(9, 'c-lain'))
vi.mock('../cco/api-cco', () => ({ useCco: vi.fn() }))
vi.mock('../pengawasan/api-foto', async (asli) => ({ ...(await asli<object>()), useFoto: () => ({ isLoading: false, data: foto }), useUrlTanda: () => ({ isLoading: false, data: new Map(foto.map((f) => [f.path_thumb, `https://cdn/${f.id}`])) }) }))
vi.mock('../proyek/api', async (asli) => ({ ...(await asli<object>()), useProyek: () => ({ isLoading: false, data: { pejabat: [], proyek: { id: 'p1', nama_sekolah: 'SDN 1', nilai_bantuan: 1, kabupaten: 'Contoh', jenjang: 'SD', tahun_anggaran: 2026 } } }) }))
vi.mock('../tim/api', () => ({ usePenugasan: () => ({ data: [] }), useAnggotaKantor: () => ({ data: [] }) }))

const tampil = (status: string) => {
  ;(useCco as Mock).mockReturnValue({ isLoading: false, data: { cco: [{ id: 'c1', proyek_id: 'p1', nomor: 'CCO-01', tanggal: '2026-08-10', alasan: 'Ukuran', status }], item: [] } })
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/cetak/cco/c1']}><Routes><Route path="/proyek/:id/cetak/cco/:ccoId" element={<HalamanCetakCco />} /></Routes></MemoryRouter></QueryClientProvider>)
}

test('lampiran foto CCO: hanya foto CCO itu, urut tanggal, enam per lembar', () => {
  tampil('disetujui')
  const lembar = screen.getAllByRole('list', { name: /^Lampiran foto lembar/ })
  expect(lembar.map((l) => within(l).getAllByRole('img').map((i) => i.getAttribute('alt')))).toEqual([
    [1, 2, 3, 4, 5, 6].map((n) => `${n} Agustus 2026 · Foto ${n}`), ['7 Agustus 2026 · Foto 7'],
  ])
  expect(screen.queryByText('DRAF')).toBeNull()
})

test('draf CCO tercetak dengan tanda DRAF', () => {
  tampil('draf')
  expect(screen.getByText('DRAF')).toBeInTheDocument()
})
