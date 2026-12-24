import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import type { Proyek } from '../../lib/db-types'
import { kembalikanCco, setujuiCco } from '../cco/api-cco'
import { useKeputusan } from './api-kendali'
import { PerluKeputusan } from './PerluKeputusan'

vi.mock('./api-kendali', () => ({ useKeputusan: vi.fn() }))
vi.mock('../tim/api', () => ({ useAnggotaKantor: () => ({ data: [{ id: 'w', nama: 'Budi' }] }) }))
vi.mock('../pengawasan/api-foto', () => ({ useFoto: () => ({ data: [] }) }))
vi.mock('../cco/api-cco', () => ({
  useCco: () => ({ data: { cco: [{ id: 'c1', proyek_id: 'a', nomor: 'CCO-01', tanggal: '2026-12-01', alasan: 'Plafon bertambah', status: 'usulan' }],
    item: [{ id: 'i', cco_id: 'c1', proyek_id: 'a', rab_item_id: 'r', uraian: 'Pasang plafon', satuan: 'm2', volume_semula: 100, volume_menjadi: 110, harga_satuan: 50_000 }] } }),
  setujuiCco: vi.fn(async () => undefined), kembalikanCco: vi.fn(async () => undefined),
}))
const daftar = [
  { kunci: 'c', jenis: 'cco', proyekId: 'a', sekolah: 'SDN Satu', judul: 'Usulan CCO-01', ket: 'Plafon bertambah', oleh: 'w', sejak: '2026-12-01', ccoId: 'c1' },
  { kunci: 'r', jenis: 'rab', proyekId: 'b', sekolah: 'SMPN Dua', judul: 'RAB menunggu dicek', ket: '', oleh: null, sejak: '2026-12-02' },
]
const tampil = (satu = false) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><PerluKeputusan proyek={[] as Proyek[]} satu={satu} /></MemoryRouter></QueryClientProvider>)
beforeEach(() => { vi.clearAllMocks(); (useKeputusan as Mock).mockReturnValue({ daftar, gagal: false }) })

test('daftar keputusan; CCO bisa diperiksa isinya lalu disetujui', async () => {
  const c = vi.spyOn(window, 'confirm').mockReturnValue(true)
  tampil()
  expect(screen.getByText('2 menunggu')).toBeInTheDocument()
  expect(screen.getByText(/Budi/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Periksa RAB menunggu dicek SMPN Dua' })).toHaveAttribute('href', '/proyek/b/rab')
  await userEvent.click(screen.getByRole('button', { name: 'Periksa Usulan CCO-01 SDN Satu' }))
  const d = within(screen.getByRole('dialog', { name: 'Periksa CCO-01' }))
  expect(d.getByRole('row', { name: /Pasang plafon/ })).toHaveTextContent('100110500.000,00')
  await userEvent.click(d.getByRole('button', { name: 'Setujui' }))
  await waitFor(() => expect(setujuiCco).toHaveBeenCalledWith('c1'))
  c.mockRestore()
})

test('CCO dikembalikan: catatan wajib', async () => {
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Periksa Usulan CCO-01 SDN Satu' }))
  await userEvent.click(screen.getByRole('button', { name: 'Kembalikan' }))
  await userEvent.click(screen.getByRole('button', { name: 'Kembalikan' }))
  expect(screen.getByText('Isi catatan dulu')).toBeInTheDocument()
  expect(kembalikanCco).not.toHaveBeenCalled()
  await userEvent.type(screen.getByLabelText('Catatan untuk pengawas'), 'Foto kurang')
  await userEvent.click(screen.getByRole('button', { name: 'Kembalikan' }))
  await waitFor(() => expect(kembalikanCco).toHaveBeenCalledWith('c1', 'Foto kurang'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

test('kosong: beranda memberi tahu, dashboard proyek tidak menampilkan panel', () => {
  ;(useKeputusan as Mock).mockReturnValue({ daftar: [], gagal: false })
  const { unmount } = tampil()
  expect(screen.getByText('Tidak ada yang menunggu keputusan.')).toBeInTheDocument()
  unmount(); tampil(true)
  expect(screen.queryByRole('region', { name: 'Perlu keputusan' })).toBeNull()
})
