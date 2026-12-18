import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { useJabatan } from '../tim/useJabatan'
import { HalamanLaporan } from './HalamanLaporan'

vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { pejabat: [], proyek: { id: 'p1', nama_sekolah: 'SDN 1', tanggal_mulai: '2026-08-03', durasi_hari: 30 } } }) }))
vi.mock('./api-pengawasan', () => ({ usePengawasan: () => ({ isLoading: false, data: { harian: [{ id: 'h1', tanggal: '2026-08-05' }, { id: 'h2', tanggal: '2026-08-04' }] } }) }))
vi.mock('../cco/api-cco', () => ({ useCco: () => ({ data: { cco: [{ id: 'c1', nomor: 'CCO-01', status: 'disetujui', tanggal: '2026-09-01' }], item: [] } }) }))
vi.mock('../perencanaan/api-kerusakan', () => ({ useKerusakan: () => ({ data: [] }) }))
vi.mock('../dokumen-sekolah/PanelDokumenSekolah', () => ({ PanelDokumenSekolah: () => <p>Panel nomor surat</p> }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: vi.fn() }))
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u', team_leader: false } }) }))
vi.mock('../dokumen/HalamanBundel', () => ({ IsiBundel: ({ path }: { path: string[] }) => <p>Pratinjau {path.join(' + ')}</p> }))

const tampil = (jabatan: string[]) => {
  ;(useJabatan as Mock).mockReturnValue(jabatan)
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/laporan']}><Routes><Route path="/proyek/:id/laporan" element={<HalamanLaporan />} /></Routes></MemoryRouter></QueryClientProvider>)
}
beforeEach(() => localStorage.clear())

test('perencana hanya melihat tab Perencanaan dengan dokumen tercentang & tautan bundel', () => {
  tampil(['perencana'])
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Perencanaan'])
  expect(screen.getByRole('checkbox', { name: 'RPD (penggunaan dana)' })).toBeChecked()
  expect(screen.getByRole('link', { name: /Cetak bundel \(8 dokumen\)/ })).toHaveAttribute('href', expect.stringContaining('/proyek/p1/cetak/bundel?judul=Perencanaan&d=cetak%2Frab'))
  expect(screen.getByRole('button', { name: 'Ekspor Excel RAB lengkap' })).toBeInTheDocument()
})

test('pengawas: tab harian memakai tanggal terpilih; hilangkan centang mengurangi bundel; pratinjau langsung', async () => {
  tampil(['pengawas'])
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Harian', 'Mingguan', 'Bulanan', 'Akhir', 'Surat & BA'])
  expect(screen.getByLabelText('Tanggal')).toHaveValue('2026-08-05')
  await userEvent.selectOptions(screen.getByLabelText('Tanggal'), '2026-08-04')
  expect(screen.getByRole('link', { name: 'Buka Laporan harian' })).toHaveAttribute('href', '/proyek/p1/cetak/harian/2026-08-04')
  await userEvent.click(screen.getByRole('tab', { name: 'Mingguan' }))
  await userEvent.click(screen.getByRole('checkbox', { name: /fasilitator/ }))
  expect(screen.getByRole('link', { name: /Cetak bundel \(1 dokumen\)/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pratinjau langsung' }))
  expect(screen.getByText(/^Pratinjau cetak\/mingguan\/\d+$/)).toBeInTheDocument()
})

test('admin: tab Surat & BA memuat panel nomor surat dan BA CCO; tab Keuangan per bulan', async () => {
  tampil(['admin'])
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Bulanan', 'Surat & BA', 'Keuangan'])
  await userEvent.click(screen.getByRole('tab', { name: 'Surat & BA' }))
  expect(screen.getByText('Panel nomor surat')).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'BA CCO CCO-01' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('tab', { name: 'Keuangan' }))
  const daftar = screen.getByRole('group', { name: 'Isi bundel PDF' })
  expect(within(daftar).getByRole('checkbox', { name: 'Buku bank' })).toBeChecked()
  expect(screen.getByRole('link', { name: 'Buka Buku bank' })).toHaveAttribute('href', '/proyek/p1/keuangan/cetak/buku/bank/2026-08')
})
