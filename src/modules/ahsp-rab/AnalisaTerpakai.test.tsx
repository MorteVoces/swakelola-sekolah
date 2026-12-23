import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import { S, simBaru, type Sim } from '../../../tests/web/sim-server'
import { HalamanPustaka } from './HalamanPustaka'

vi.mock('./api-rab', async () => ({ ...(await import('../../../tests/web/sim-server')).apiRab }))
vi.mock('./api-pustaka', async () => ({ ...(await import('../../../tests/web/sim-server')).apiPustaka, useBolehKelolaPustaka: () => false }))

const ruang = (id: string, urutan: number, nama: string) => ({ id, proyek_id: 'p1', urutan, kategori: 'rehabilitasi', nama, jumlah: 1, satuan: 'Ruang', judul_draf: [] })
const item = (id: string, menu_id: string, uraian: string, ahsp_id: string | null) =>
  ({ id, proyek_id: 'p1', menu_id, urutan: 1, ahsp_id, uraian, satuan: 'm2', volume: '20', harga_manual: ahsp_id ? null : 0, kelompok: 'Pekerjaan plafon' })

function tampil(o: Partial<Sim>, url = '/proyek/p1/analisa') {
  S.sim = simBaru(o)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <Routes><Route path="/proyek/:id/analisa" element={<HalamanPustaka />} /><Route path="/pustaka" element={<HalamanPustaka />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

test('tab analisa proyek langsung menampilkan analisa terpakai dengan harga RAB; rinciannya dibuka di baris', async () => {
  tampil({ menu: [ruang('m1', 1, 'Kelas 1'), ruang('m2', 2, 'Kelas 2')], item: [item('i1', 'm1', 'Plafon kelas', 'aPlafon'), item('i2', 'm2', 'Plafon selasar', 'aPlafon'), item('i3', 'm2', 'Papan nama', null)] })
  const t = await screen.findByRole('table', { name: 'Analisa yang dipakai di RAB' })
  const baris = within(t).getByRole('row', { name: 'Pasang plafon gypsum' })
  expect(baris).toHaveTextContent('A.4.4')
  expect(baris).toHaveTextContent('Resmi')
  expect(baris).toHaveTextContent('2 pekerjaan')
  expect(baris).toHaveTextContent('72.250,00')
  expect(screen.getByText('1 pekerjaan belum ada analisa')).toBeInTheDocument()
  await userEvent.click(within(baris).getByRole('button', { name: 'Pasang plafon gypsum' }))
  expect(screen.getByText('Plafon selasar')).toHaveTextContent('Plafon selasar (Kelas 2)')
  expect(screen.getByRole('table', { name: 'Analisa Pasang plafon gypsum' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Semua kumpulan analisa' })).toBeInTheDocument()
})

test('RAB tanpa analisa: diberi tahu cara memilihnya', async () => {
  tampil({ menu: [], item: [] })
  expect(await screen.findByText(/Belum ada analisa yang dipakai/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Buka RAB' })).toHaveAttribute('href', '/proyek/p1/rab')
})

test('master analisa di menu utama tidak menampilkan daftar terpakai', async () => {
  tampil({}, '/pustaka')
  expect(await screen.findByRole('heading', { name: 'Master Analisa & Harga Satuan' })).toBeInTheDocument()
  expect(screen.queryByText('Dipakai di RAB')).toBeNull()
})
