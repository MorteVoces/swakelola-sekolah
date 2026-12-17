import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { dataRabContoh } from '../ahsp-rab/rab-uji'
import * as api from './api-backup'
import { useJabatan } from '../tim/useJabatan'
import { ToastProvider } from '../../layout/Toast'
import { HalamanBackup } from './HalamanBackup'

const rab = dataRabContoh({ status: 'disahkan' })
const item = rab.item[0]
const segmen = vi.hoisted(() => ({ data: [] as api.SegmenDb[] }))
vi.mock('./api-backup', async (asli) => ({ ...(await asli<typeof api>()), useBackup: () => ({ isLoading: false, data: segmen.data }), simpanBackup: vi.fn() }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ isLoading: false, data: rab }) }))
vi.mock('./api-cco', () => ({ useCco: () => ({ isLoading: false, data: { cco: [], item: [] } }) }))
vi.mock('../pengawasan/api-foto', () => ({ useFoto: () => ({ data: [{ id: 'f1', rab_item_id: item.id }] }) }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { pejabat: [], proyek: { id: 'p1', nama_sekolah: 'SDN 1' } } }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: vi.fn() }))
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u', team_leader: false } }) }))

const tampil = (jabatan: string[]) => {
  ;(useJabatan as Mock).mockReturnValue(jabatan)
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/backup']}><ToastProvider><Routes><Route path="/proyek/:id/backup" element={<HalamanBackup />} /></Routes></ToastProvider></MemoryRouter></QueryClientProvider>)
}
beforeEach(() => { vi.clearAllMocks(); segmen.data = [] })

test('item tanpa segmen memakai volume kontrak; foto per item terhitung', () => {
  tampil(['pengawas'])
  const baris = screen.getByRole('row', { name: new RegExp(`^${item.uraian}`) })
  expect(within(baris).getByTestId('vol-realisasi')).toHaveTextContent(within(baris).getByTestId('vol-kontrak').textContent!)
  expect(within(baris).getByTestId('vol-realisasi')).toHaveTextContent('dari kontrak')
  expect(within(baris).getByRole('link', { name: 'Foto (1)' })).toHaveAttribute('href', '/proyek/p1/galeri')
})

test('pengawas menambah segmen, volume & deviasi langsung dihitung, lalu disimpan', async () => {
  ;(api.simpanBackup as Mock).mockResolvedValue(undefined)
  tampil(['pengawas'])
  await userEvent.click(screen.getByRole('button', { name: `Tambah segmen ${item.uraian}` }))
  await userEvent.type(screen.getByLabelText(`Panjang segmen 1 ${item.uraian}`), '4')
  await userEvent.type(screen.getByLabelText(`Lebar segmen 1 ${item.uraian}`), '2,5')
  const baris = screen.getByRole('row', { name: new RegExp(`^${item.uraian}`) })
  expect(within(baris).getByTestId('vol-realisasi')).toHaveTextContent('10')
  await userEvent.click(screen.getByRole('button', { name: /Simpan perubahan \(1 item\)/ }))
  expect(api.simpanBackup).toHaveBeenCalledWith('p1', item.id, 'realisasi', [expect.objectContaining({ label: 'Segmen 1', qty: 1, p: 4, l: 2.5, t: null, koef: null })])
})

test('selain pengawas/TL hanya melihat', () => {
  segmen.data = [{ id: 's1', rab_item_id: item.id, jenis: 'realisasi', urutan: 1, label: 'A1', qty: 1, p: 3, l: 2, t: null, koef: null }]
  tampil(['admin'])
  expect(screen.queryByRole('button', { name: /Tambah segmen/ })).toBeNull()
  expect(screen.getByText('A1')).toBeInTheDocument()
  const baris = screen.getByRole('row', { name: new RegExp(`^${item.uraian}`) })
  expect(within(baris).getByTestId('vol-realisasi')).toHaveTextContent('6')
})

test('ukuran "1.234,5" dibaca 1234,5; isian tak terbaca ditandai dan tidak bisa disimpan', async () => {
  ;(api.simpanBackup as Mock).mockResolvedValue(undefined)
  tampil(['pengawas'])
  await userEvent.click(screen.getByRole('button', { name: `Tambah segmen ${item.uraian}` }))
  await userEvent.type(screen.getByLabelText(`Panjang segmen 1 ${item.uraian}`), '1.234,5')
  const baris = screen.getByRole('row', { name: new RegExp(`^${item.uraian}`) })
  expect(within(baris).getByTestId('vol-realisasi')).toHaveTextContent('1.234,5')
  const l = screen.getByLabelText(`Lebar segmen 1 ${item.uraian}`)
  await userEvent.type(l, '2x')
  expect(l).toHaveAttribute('aria-invalid', 'true')
  await userEvent.click(screen.getByRole('button', { name: /Simpan perubahan/ }))
  expect(api.simpanBackup).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent(/belum benar/)
})

test('isian yang diketik selama menyimpan tidak hilang; isian dikunci saat menyimpan', async () => {
  let selesai!: () => void
  ;(api.simpanBackup as Mock).mockImplementation(() => new Promise<void>((r) => { selesai = r }))
  tampil(['pengawas'])
  await userEvent.click(screen.getByRole('button', { name: `Tambah segmen ${item.uraian}` }))
  await userEvent.type(screen.getByLabelText(`Panjang segmen 1 ${item.uraian}`), '4')
  await userEvent.click(screen.getByRole('button', { name: /Simpan perubahan/ }))
  expect(screen.getByLabelText(`Panjang segmen 1 ${item.uraian}`)).toBeDisabled()
  selesai()
  expect(await screen.findByText('1 item tersimpan.')).toBeInTheDocument()
})

test('backup volume RAB (perencana): simpan sebagai rencana; setelah RAB disahkan hanya baca', async () => {
  ;(api.simpanBackup as Mock).mockResolvedValue(undefined)
  ;(useJabatan as Mock).mockReturnValue(['perencana'])
  rab.proyek.status_rab = 'draf'
  const halaman = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/rab/backup']}><Routes><Route path="/proyek/:id/rab/backup" element={<HalamanBackup jenis="rencana" />} /></Routes></MemoryRouter></QueryClientProvider>)
  const { unmount } = halaman()
  expect(screen.getByRole('heading', { name: /Backup volume RAB/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: `Tambah segmen ${item.uraian}` }))
  await userEvent.type(screen.getByLabelText(`Panjang segmen 1 ${item.uraian}`), '5')
  await userEvent.click(screen.getByRole('button', { name: /Simpan perubahan/ }))
  expect(api.simpanBackup).toHaveBeenCalledWith('p1', item.id, 'rencana', [expect.objectContaining({ p: 5 })])
  unmount()
  rab.proyek.status_rab = 'disahkan'
  halaman()
  expect(screen.queryByRole('button', { name: /Tambah segmen/ })).toBeNull()
  expect(screen.getByText(/RAB sudah disahkan/)).toBeInTheDocument()
})

test('panduan: setelah backup realisasi tersimpan muncul tautan ke CCO', async () => {
  ;(api.simpanBackup as Mock).mockResolvedValue(undefined)
  tampil(['pengawas'])
  await userEvent.click(screen.getByRole('button', { name: `Tambah segmen ${item.uraian}` }))
  await userEvent.type(screen.getByLabelText(`Panjang segmen 1 ${item.uraian}`), '4')
  await userEvent.click(screen.getByRole('button', { name: /Simpan perubahan \(1 item\)/ }))
  expect(await screen.findByRole('link', { name: 'Buka CCO' })).toHaveAttribute('href', '/proyek/p1/cco')
})
