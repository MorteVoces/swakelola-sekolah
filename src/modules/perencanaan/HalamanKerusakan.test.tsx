import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { ToastProvider } from '../../layout/Toast'
import { HalamanKerusakan } from './HalamanKerusakan'
import * as api from './api-kerusakan'
import { useSesi } from '../../auth/useSesi'

vi.mock('./api-kerusakan', () => ({ useKerusakan: vi.fn(), simpanKerusakan: vi.fn() }))
const MENU = [{ id: 'm1', proyek_id: 'p1', urutan: 1, kategori: 'rehabilitasi', nama: 'Ruang Kelas 1', jumlah: 1, satuan: 'Ruang' },
  { id: 'm2', proyek_id: 'p1', urutan: 2, kategori: 'bangun_baru', nama: 'Ruang Kelas Baru', jumlah: 1, satuan: 'Ruang' }]
const rabData = vi.hoisted(() => ({ menu: [] as unknown[] }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ isLoading: false, data: {
  proyek: { id: 'p1', nama_sekolah: 'SDN 1', status_rab: 'disahkan' }, menu: rabData.menu, item: [], komponen: [],
} }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: vi.fn(() => ['perencana']) }))
vi.mock('../../auth/useSesi', () => ({ useSesi: vi.fn() }))

function tampil() {
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u', team_leader: false } })
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/kerusakan']}><ToastProvider><Routes><Route path="/proyek/:id/kerusakan" element={<HalamanKerusakan />} /></Routes></ToastProvider></MemoryRouter></QueryClientProvider>)
}
beforeEach(() => { vi.clearAllMocks(); rabData.menu = MENU })

test('Perencana mengisi persen rusak; tingkat kerusakan & klasifikasi dihitung; simpan mengirim komponen', async () => {
  ;(api.useKerusakan as Mock).mockReturnValue({ isLoading: false, data: [] })
  ;(api.simpanKerusakan as Mock).mockResolvedValue(undefined)
  tampil()
  const kartu = screen.getByRole('article', { name: 'Analisis Ruang Kelas 1' })
  const atap = within(kartu).getByLabelText('Rusak Rangka atap Ruang Kelas 1')
  await userEvent.clear(atap); await userEvent.type(atap, '100'); await userEvent.tab()
  const dinding = within(kartu).getByLabelText('Rusak Dinding Ruang Kelas 1')
  await userEvent.clear(dinding); await userEvent.type(dinding, '50'); await userEvent.tab()
  expect(within(kartu).getByText('18%')).toBeInTheDocument()
  expect(within(kartu).getAllByText(/Rusak ringan/).length).toBeGreaterThan(0)
  await userEvent.click(within(kartu).getByRole('button', { name: 'Simpan analisis' }))
  await waitFor(() => expect(api.simpanKerusakan).toHaveBeenCalledTimes(1))
  const k = (api.simpanKerusakan as Mock).mock.calls[0][0]
  expect(k.menu_id).toBe('m1')
  expect(k.komponen.find((c: { nama: string }) => c.nama === 'Rangka atap').rusak).toBe(100)
})

test('bobot yang tidak berjumlah 100% ditolak sebelum dikirim', async () => {
  ;(api.useKerusakan as Mock).mockReturnValue({ isLoading: false, data: [] })
  tampil()
  const b = screen.getByLabelText('Bobot Pengecatan Ruang Kelas 1')
  await userEvent.clear(b); await userEvent.type(b, '10'); await userEvent.tab()
  await userEvent.click(screen.getByRole('button', { name: 'Simpan analisis' }))
  expect(await screen.findByText('Total bobot komponen harus 100% (sekarang 106%).')).toBeInTheDocument()
  expect(api.simpanKerusakan).not.toHaveBeenCalled()
})

test('format PUPR: identitas bangunan, tahap 1 pengamatan visual (teks) dan tahap 2 volume per tingkat menghitung % rusak', async () => {
  ;(api.useKerusakan as Mock).mockReturnValue({ isLoading: false, data: [] })
  ;(api.simpanKerusakan as Mock).mockResolvedValue(undefined)
  tampil()
  const kartu = screen.getByRole('article', { name: 'Analisis Ruang Kelas 1' })
  await userEvent.type(within(kartu).getByLabelText('Luas bangunan (m²) Ruang Kelas 1'), '84')
  await userEvent.type(within(kartu).getByLabelText('Jumlah lantai Ruang Kelas 1'), '1')
  await userEvent.type(within(kartu).getByLabelText('Tahap 1 Dinding Ruang Kelas 1'), 'Tidak membahayakan keselamatan')
  await userEvent.click(within(kartu).getByRole('checkbox', { name: 'Isi tahap 2 (volume per tingkat kerusakan)' }))
  await userEvent.type(within(kartu).getByLabelText('Volume total Plafon Ruang Kelas 1'), '56')
  await userEvent.type(within(kartu).getByLabelText('Volume Sedang Plafon Ruang Kelas 1'), '20')
  await userEvent.type(within(kartu).getByLabelText('Volume Tidak sesuai/tidak ada Plafon Ruang Kelas 1'), '30')
  expect(within(kartu).getByTestId('rusak-Plafon')).toHaveTextContent('71,43')
  expect(within(kartu).getByLabelText('Rusak Dinding Ruang Kelas 1')).toBeInTheDocument()
  await userEvent.click(within(kartu).getByRole('button', { name: 'Simpan analisis' }))
  await waitFor(() => expect(api.simpanKerusakan).toHaveBeenCalledTimes(1))
  const k = (api.simpanKerusakan as Mock).mock.calls[0][0]
  expect(k.identitas).toMatchObject({ luas: 84, jumlah_lantai: 1 })
  expect(k.komponen.find((c: { nama: string }) => c.nama === 'Dinding')).toMatchObject({ tahap1: 'Tidak membahayakan keselamatan' })
  expect(k.komponen.find((c: { nama: string }) => c.nama === 'Plafon')).toMatchObject({ volume: 56, kelas: [0, 0, 0, 20, 0, 0, 30], rusak: 71.43 })
})

test('penilaian kerusakan opsional dan hanya untuk ruang rehabilitasi; ruang bangun baru tidak ditampilkan', () => {
  ;(api.useKerusakan as Mock).mockReturnValue({ isLoading: false, data: [] })
  tampil()
  expect(screen.getByRole('article', { name: 'Analisis Ruang Kelas 1' })).toBeInTheDocument()
  expect(screen.queryByRole('article', { name: 'Analisis Ruang Kelas Baru' })).toBeNull()
  expect(screen.getByText(/opsional, hanya untuk ruang rehabilitasi/)).toBeInTheDocument()
})

test('simpan otomatis: perubahan tersimpan tanpa klik Simpan, dengan toast Urungkan; status terlihat di kartu', async () => {
  ;(api.useKerusakan as Mock).mockReturnValue({ isLoading: false, data: [] })
  ;(api.simpanKerusakan as Mock).mockResolvedValue(undefined)
  tampil()
  const kartu = screen.getByRole('article', { name: 'Analisis Ruang Kelas 1' })
  await userEvent.type(within(kartu).getByLabelText('Keterangan Plafon Ruang Kelas 1'), 'Jebol')
  await waitFor(() => expect(api.simpanKerusakan).toHaveBeenCalledTimes(1), { timeout: 3000 })
  expect((api.simpanKerusakan as Mock).mock.calls[0][0].komponen.find((c: { nama: string }) => c.nama === 'Plafon').keterangan).toBe('Jebol')
  expect(within(kartu).getByText('Tersimpan otomatis')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Urungkan' })).toBeInTheDocument()
})

test('review: Urungkan mengembalikan angka yang tampil di kolom isian, bukan hanya data tersimpan', async () => {
  ;(api.useKerusakan as Mock).mockReturnValue({ isLoading: false, data: [] })
  ;(api.simpanKerusakan as Mock).mockResolvedValue(undefined)
  tampil()
  const kartu = screen.getByRole('article', { name: 'Analisis Ruang Kelas 1' })
  const rusak = within(kartu).getByLabelText('Rusak Dinding Ruang Kelas 1')
  const awal = (rusak as HTMLInputElement).value
  await userEvent.clear(rusak)
  await userEvent.type(rusak, '100')
  await userEvent.tab()
  await waitFor(() => expect(api.simpanKerusakan).toHaveBeenCalledTimes(1), { timeout: 3000 })
  await userEvent.click(screen.getByRole('button', { name: 'Urungkan' }))
  expect(within(kartu).getByLabelText('Rusak Dinding Ruang Kelas 1')).toHaveValue(awal)
})

test('belum ada ruang rehabilitasi: dijelaskan cara mengisinya, dengan tautan ke RAB', () => {
  rabData.menu = MENU.filter((m) => m.kategori !== 'rehabilitasi')
  tampil()
  expect(screen.getByText(/Tambahkan bangunan berkategori Rehabilitasi di RAB/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Buka RAB' })).toHaveAttribute('href', '/proyek/p1/rab')
})
