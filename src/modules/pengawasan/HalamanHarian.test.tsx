import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import { HalamanHarian } from './HalamanHarian'

vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u1', team_leader: false } }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: () => ['pengawas'] }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { proyek: { id: 'p1', nama_sekolah: 'SDN 1', tanggal_mulai: '2026-08-03' }, pejabat: [] } }) }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ data: { item: [] } }) }))
const pg = vi.hoisted(() => ({ data: { harian: [] as unknown[], tenaga: [] as unknown[], alat: [] as unknown[], material: [], kegiatan: [] as unknown[], jadwal: [], mc0: null, mc0Item: [] } }))
vi.mock('./api-pengawasan', async (asli) => ({ ...(await asli<object>()),
  usePengawasan: () => ({ isLoading: false, data: pg.data }) }))
vi.mock('./ringkas', async (asli) => ({ ...(await asli<object>()), hariIniIso: () => '2026-08-12' }))
vi.mock('./api-foto', () => ({ useFoto: () => ({ data: [] }), useUrlTanda: () => ({ data: new Map() }) }))

const tampil = (url: string) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[url]}><Routes><Route path="/proyek/:id/harian" element={<HalamanHarian />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
)

beforeEach(() => { localStorage.clear(); pg.data = { ...pg.data, harian: [], tenaga: [], alat: [], kegiatan: [] } })

test('dibuka dari tombol + di dock (?isi=hari-ini): form laporan hari ini langsung terbuka', () => {
  tampil('/proyek/p1/harian?isi=hari-ini')
  expect(screen.queryByRole('button', { name: 'Isi laporan hari ini' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Simpan laporan' })).toBeInTheDocument()
})

test('dibuka biasa: daftar laporan dengan tombol isi laporan', () => {
  tampil('/proyek/p1/harian')
  expect(screen.getByRole('button', { name: 'Isi laporan hari ini' })).toBeInTheDocument()
})

test('riwayat ala Rumpaka: kelengkapan per hari dan salin ke hari ini mengisi tenaga, alat & cuaca', async () => {
  pg.data = { ...pg.data,
    harian: [{ id: 'h1', proyek_id: 'p1', tanggal: '2026-08-11', cuaca_pagi: 'cerah', cuaca_siang: 'hujan', cuaca_sore: 'cerah', catatan: '', kendala: '', dibuat_oleh: null }],
    tenaga: [{ laporan_id: 'h1', jenis: 'tukang', jumlah: 4 }], alat: [{ id: 'a1', laporan_id: 'h1', nama: 'Molen', jumlah: 1 }], kegiatan: [] }
  tampil('/proyek/p1/harian')
  const riwayat = screen.getByRole('list', { name: 'Riwayat laporan harian' })
  const hari = within(riwayat).getByRole('listitem')
  expect(hari).toHaveTextContent('11 Agustus 2026')
  expect(within(hari).getByText('Belum: kegiatan, foto')).toBeInTheDocument()
  await userEvent.click(within(hari).getByRole('button', { name: 'Salin ke hari ini' }))
  expect(screen.getByLabelText('Tanggal')).toHaveValue('2026-08-12')
  expect(screen.getByLabelText('Tukang')).toHaveValue('4')
  expect(screen.getByLabelText('Cuaca siang')).toHaveValue('hujan')
  expect(screen.getByDisplayValue('Molen')).toBeInTheDocument()
})

test('saklar Mingguan: daftar minggu dengan rencana, realisasi & deviasi; pilihan diingat', async () => {
  tampil('/proyek/p1/harian')
  await userEvent.click(screen.getByRole('button', { name: 'Mingguan' }))
  const tabel = screen.getByRole('table', { name: 'Daftar minggu' })
  expect(within(tabel).getByRole('row', { name: /^Minggu ke-2/ })).toHaveTextContent('Berjalan')
  expect(localStorage.getItem('rs-harian-mode-p1')).toBe('mingguan')
})
