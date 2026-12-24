import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import * as api from '../keuangan/api-keuangan'
import { useJabatan } from '../tim/useJabatan'
import { HalamanLogistik } from './HalamanLogistik'

const data: api.DataKeuangan = {
  transaksi: [], pajak: [], pekerja: [], hariKerja: [], transport: [], penerima: [], pelaksana: [], aktual: [], bayarUpah: [], tutup: [], nota: [],
  material: [
    { id: 'a', proyek_id: 'p1', tanggal: '2026-08-01', nama: 'Semen', satuan: 'zak', jenis: 'masuk', volume: 40, keterangan: '', nomor_bpb: '1' },
    { id: 'b', proyek_id: 'p1', tanggal: '2026-08-05', nama: 'Semen', satuan: 'zak', jenis: 'keluar', volume: 45, keterangan: 'Pondasi', nomor_bpb: '' },
    { id: 'c', proyek_id: 'p1', tanggal: '2026-08-03', nama: 'Pasir pasang', satuan: 'm3', jenis: 'masuk', volume: 4, keterangan: '', nomor_bpb: '2' },
  ],
}
vi.mock('../keuangan/api-keuangan', async (asli) => ({ ...(await asli<typeof api>()), useKeuangan: () => ({ isLoading: false, data }), tambahMaterial: vi.fn(), ubahMaterial: vi.fn(), hapusMaterial: vi.fn() }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { pejabat: [], proyek: { id: 'p1', nama_sekolah: 'SDN 1', kabupaten: 'Kota Bogor' } } }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: vi.fn() }))
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u', team_leader: false } }) }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ data: undefined }) }))

const tampil = (jabatan: string[]) => {
  ;(useJabatan as Mock).mockReturnValue(jabatan)
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/logistik']}><Routes><Route path="/proyek/:id/logistik" element={<HalamanLogistik />} /></Routes></MemoryRouter></QueryClientProvider>)
}
beforeEach(() => vi.clearAllMocks())

test('ringkasan sisa stok per material; sisa minus ditandai', () => {
  tampil(['admin'])
  const tabel = screen.getByRole('table', { name: 'Sisa stok material' })
  expect(within(tabel).getByRole('row', { name: /Pasir pasang/ })).toHaveTextContent('4')
  const semen = within(tabel).getByRole('row', { name: /Semen/ })
  expect(semen).toHaveTextContent('-5')
  expect(within(semen).getByText('-5')).toHaveClass('badge')
})

test('admin mencatat material masuk dengan nomor BPB otomatis', async () => {
  ;(api.tambahMaterial as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  expect(screen.getByLabelText('No. BPB')).toHaveValue('3')
  await userEvent.type(screen.getByLabelText('Material'), 'Bata merah')
  await userEvent.selectOptions(screen.getByLabelText('Satuan'), 'bh')
  await userEvent.type(screen.getByLabelText('Volume'), '1000')
  await userEvent.click(screen.getByRole('button', { name: 'Catat mutasi' }))
  expect(api.tambahMaterial).toHaveBeenCalledWith(expect.objectContaining({ proyek_id: 'p1', nama: 'Bata merah', satuan: 'bh', jenis: 'masuk', volume: 1000, nomor_bpb: '3' }))
})

test('material keluar tidak memakai nomor BPB', async () => {
  ;(api.tambahMaterial as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  await userEvent.selectOptions(screen.getByLabelText('Mutasi'), 'keluar')
  expect(screen.queryByLabelText('No. BPB')).toBeNull()
  await userEvent.type(screen.getByLabelText('Material'), 'Semen')
  await userEvent.selectOptions(screen.getByLabelText('Satuan'), 'zak')
  await userEvent.type(screen.getByLabelText('Volume'), '2')
  await userEvent.click(screen.getByRole('button', { name: 'Catat mutasi' }))
  expect(api.tambahMaterial).toHaveBeenCalledWith(expect.objectContaining({ jenis: 'keluar', nomor_bpb: '' }))
})

test('buku per material menampilkan baris format BUKU MATERIAL', async () => {
  tampil(['admin'])
  await userEvent.selectOptions(screen.getByLabelText('Buku material'), 'semen|zak')
  const buku = screen.getByRole('table', { name: 'Buku material Semen' })
  expect(within(buku).getByRole('row', { name: /Pondasi/ })).toHaveTextContent('45')
})

test('peran lain hanya melihat (tanpa form)', () => {
  tampil(['pengawas'])
  expect(screen.queryByRole('button', { name: 'Catat mutasi' })).toBeNull()
  expect(screen.getByRole('table', { name: 'Sisa stok material' })).toBeInTheDocument()
})

test('volume dari keypad HP "2.5" dibaca 2,5 (bukan 25)', async () => {
  ;(api.tambahMaterial as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Material'), 'Pasir pasang')
  await userEvent.selectOptions(screen.getByLabelText('Satuan'), 'm3')
  await userEvent.type(screen.getByLabelText('Volume'), '2.5')
  await userEvent.click(screen.getByRole('button', { name: 'Catat mutasi' }))
  expect(api.tambahMaterial).toHaveBeenCalledWith(expect.objectContaining({ volume: 2.5 }))
})

test('mutasi yang salah catat bisa diubah lewat form yang sama', async () => {
  ;(api.ubahMaterial as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  await userEvent.selectOptions(screen.getByLabelText('Buku material'), 'semen|zak')
  await userEvent.click(screen.getByRole('button', { name: /^Ubah mutasi Semen .*5/ }))
  expect(screen.getByLabelText('Volume')).toHaveValue('45')
  await userEvent.clear(screen.getByLabelText('Volume'))
  await userEvent.type(screen.getByLabelText('Volume'), '35')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan perubahan' }))
  expect(api.ubahMaterial).toHaveBeenCalledWith('b', { tanggal: '2026-08-05', nama: 'Semen', satuan: 'zak', jenis: 'keluar', volume: 35, keterangan: 'Pondasi', nomor_bpb: '' })
  expect(api.tambahMaterial).not.toHaveBeenCalled()
  expect(await screen.findByRole('button', { name: 'Catat mutasi' })).toBeInTheDocument()
})
