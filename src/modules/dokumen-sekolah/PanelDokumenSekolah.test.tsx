import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { PanelDokumenSekolah } from './PanelDokumenSekolah'
import * as api from './api-dokumen-sekolah'
import { useSesi } from '../../auth/useSesi'
import { useJabatan } from '../tim/useJabatan'

vi.mock('./api-dokumen-sekolah', () => ({ useDokumenSekolah: vi.fn(), simpanDokumenSekolah: vi.fn() }))
vi.mock('../../auth/useSesi', () => ({ useSesi: vi.fn() }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: vi.fn() }))

function tampil(jabatan: string[], tl = false) {
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u', team_leader: tl } })
  ;(useJabatan as Mock).mockReturnValue(jabatan)
  ;(api.useDokumenSekolah as Mock).mockReturnValue({ isLoading: false, data: new Map([['kemajuan', { jenis: 'kemajuan', nomor: '421/015', tanggal: '2026-10-01' }]]) })
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><PanelDokumenSekolah proyekId="p1" /></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => vi.clearAllMocks())

test('empat dokumen sekolah dengan tautan cetak; isian tersimpan tampil', () => {
  tampil(['admin'])
  const tautan = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
  expect(tautan).toEqual(['/proyek/p1/cetak/sekolah/pendahuluan', '/proyek/p1/cetak/sekolah/kemajuan', '/proyek/p1/cetak/sekolah/bast/p2sp', '/proyek/p1/cetak/sekolah/bast/dinas'])
  expect(screen.getByLabelText('Nomor Laporan Kemajuan')).toHaveValue('421/015')
  expect(screen.getByLabelText('Tanggal Laporan Kemajuan')).toHaveValue('2026-10-01')
})

test('Admin menyimpan nomor & tanggal BAST', async () => {
  ;(api.simpanDokumenSekolah as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Nomor BAST P2SP ke Kepala Sekolah'), 'BAST/01')
  const baris = screen.getByLabelText('Nomor BAST P2SP ke Kepala Sekolah').closest('li')!
  await userEvent.click(within(baris).getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(api.simpanDokumenSekolah).toHaveBeenCalledWith('p1', { jenis: 'bast_p2sp', nomor: 'BAST/01', tanggal: null }))
  expect(await within(baris).findByText('Tersimpan.')).toBeInTheDocument()
})

test('pengawas hanya melihat: isian terkunci, tanpa tombol simpan', () => {
  tampil(['pengawas'])
  expect(screen.queryByRole('button', { name: 'Simpan' })).toBeNull()
  expect(screen.getByLabelText('Nomor Laporan Pendahuluan')).toBeDisabled()
})
