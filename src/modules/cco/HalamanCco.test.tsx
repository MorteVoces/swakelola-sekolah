import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { dataRabContoh } from '../ahsp-rab/rab-uji'
import * as apiCco from './api-cco'
import type { SegmenDb } from './api-backup'
import { useJabatan } from '../tim/useJabatan'
import { HalamanCco } from './HalamanCco'

const rab = dataRabContoh({ status: 'disahkan', lumpsum: true })
const backup: SegmenDb[] = [{ id: 's1', rab_item_id: 'i1', jenis: 'realisasi', urutan: 1, label: 'A', qty: 1, p: 15, l: null, t: null, koef: null }]
vi.mock('./api-cco', async (asli) => ({ ...(await asli<typeof apiCco>()), useCco: () => ({ isLoading: false, data: { cco: [], item: [] } }), simpanCco: vi.fn() }))
vi.mock('./api-backup', async (asli) => ({ ...(await asli<object>()), useBackup: () => ({ isLoading: false, data: backup }) }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ isLoading: false, data: rab }) }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { pejabat: [], proyek: { id: 'p1', nama_sekolah: 'SDN 1', nilai_bantuan: 300_000_000, tanggal_mulai: '2026-08-01', durasi_hari: 120 } } }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: vi.fn() }))
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u', team_leader: false } }) }))

const tampil = () => {
  ;(useJabatan as Mock).mockReturnValue(['pengawas'])
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/cco']}><Routes><Route path="/proyek/:id/cco" element={<HalamanCco />} /></Routes></MemoryRouter></QueryClientProvider>)
}
beforeEach(() => vi.clearAllMocks())

test('semua item bisa ditampilkan: volume CCO awal = kontrak, status Tetap', async () => {
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Usulkan CCO' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Tampilkan semua item' }))
  const bata = screen.getByRole('row', { name: /^Pasangan bata/ })
  expect(within(bata).getByLabelText('Volume CCO Pasangan bata')).toHaveValue('12,5')
  expect(within(bata).getByText('Tetap')).toBeInTheDocument()
  expect(within(screen.getByRole('row', { name: /^Papan informasi/ })).getByText('Tetap')).toBeInTheDocument()
})

test('ubah volume → status Tambah, ringkasan Adendum; ambil dari backup; samakan dengan kontrak', async () => {
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Usulkan CCO' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Tampilkan semua item' }))
  const vol = screen.getByLabelText('Volume CCO Papan informasi')
  await userEvent.clear(vol)
  await userEvent.type(vol, '0')
  expect(within(screen.getByRole('row', { name: /^Papan informasi/ })).getByText('Dihapus')).toBeInTheDocument()
  expect(screen.getByRole('status', { name: 'Ringkasan CCO' })).toHaveTextContent('Adendum')
  await userEvent.click(screen.getByRole('button', { name: 'Ambil dari Backup volume' }))
  expect(screen.getByLabelText('Volume CCO Pasangan bata')).toHaveValue('15')
  expect(within(screen.getByRole('row', { name: /^Pasangan bata/ })).getByText('Tambah')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Kembalikan ke kontrak' }))
  expect(screen.getByLabelText('Volume CCO Pasangan bata')).toHaveValue('12,5')
  expect(screen.getByLabelText('Volume CCO Papan informasi')).toHaveValue('1')
})

test('simpan hanya mengirim item yang berubah dan pekerjaan baru', async () => {
  ;(apiCco.simpanCco as Mock).mockResolvedValue(undefined)
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Usulkan CCO' }))
  await userEvent.type(screen.getByLabelText('Alasan perubahan'), 'Ukuran lapangan')
  await userEvent.click(screen.getByRole('button', { name: 'Ambil dari Backup volume' }))
  await userEvent.click(screen.getByRole('button', { name: 'Pekerjaan baru' }))
  await userEvent.type(screen.getByLabelText('Uraian pekerjaan baru 1'), 'Talang air')
  await userEvent.selectOptions(screen.getByLabelText('Satuan pekerjaan baru 1'), 'm1')
  await userEvent.selectOptions(screen.getByLabelText('Bangunan pekerjaan baru 1'), 'm1')
  await userEvent.type(screen.getByLabelText('Volume pekerjaan baru 1'), '6')
  await userEvent.type(screen.getByLabelText('Harga satuan pekerjaan baru 1'), '85.000')
  expect(within(screen.getByRole('row', { name: /Talang air/ })).getByText('Baru')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Ajukan ke Team Leader' }))
  expect(apiCco.simpanCco).toHaveBeenCalledWith(expect.objectContaining({ alasan: 'Ukuran lapangan' }), [
    expect.objectContaining({ rab_item_id: 'i1', uraian: 'Pasangan bata', volume_semula: 12.5, volume_menjadi: 15 }),
    { rab_item_id: null, uraian: 'Talang air', satuan: 'm1', volume_semula: 0, volume_menjadi: 6, harga_satuan: 85_000, menu_id: 'm1' },
  ])
})

test('volume dari keypad HP: satu titik = desimal (12.375 bukan 12375); isian salah diberi galat di bawah field', async () => {
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Usulkan CCO' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Tampilkan semua item' }))
  const vol = screen.getByLabelText('Volume CCO Pasangan bata')
  await userEvent.clear(vol)
  await userEvent.type(vol, '12.375')
  expect(within(screen.getByRole('row', { name: /^Pasangan bata/ })).getByText('Kurang')).toBeInTheDocument()
  await userEvent.clear(vol)
  await userEvent.type(vol, '12,3x')
  expect(vol).toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByText('Angka tidak terbaca')).toBeInTheDocument()
})

test('hapus pekerjaan baru yang sudah diisi minta konfirmasi dengan namanya; batal = tetap', async () => {
  const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValue(false)
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Usulkan CCO' }))
  await userEvent.click(screen.getByRole('button', { name: 'Pekerjaan baru' }))
  await userEvent.type(screen.getByLabelText('Uraian pekerjaan baru 1'), 'Talang air')
  await userEvent.click(screen.getByRole('button', { name: 'Hapus pekerjaan baru 1' }))
  expect(konfirmasi).toHaveBeenCalledWith('Hapus "Talang air" dari usulan?')
  expect(screen.getByLabelText('Uraian pekerjaan baru 1')).toHaveValue('Talang air')
  konfirmasi.mockRestore()
})

test('bawaannya hanya item yang berubah; baris yang sedang diketik tidak hilang saat angkanya sempat sama', async () => {
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Usulkan CCO' }))
  expect(screen.getByText('Belum ada item yang berubah.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Ambil dari Backup volume' }))
  const vol = screen.getByLabelText('Volume CCO Pasangan bata')
  expect(vol).toHaveValue('15')
  expect(screen.queryByLabelText('Volume CCO Papan informasi')).toBeNull()
  await userEvent.clear(vol)
  await userEvent.type(vol, '12,5')
  expect(screen.getByLabelText('Volume CCO Pasangan bata')).toHaveValue('12,5')
  expect(screen.getByRole('heading', { name: /Item yang berubah/ })).toHaveTextContent('0 item')
})
