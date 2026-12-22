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

test('ala Rumpaka: tab per jenis, chip isi bundel, pratinjau lembar langsung tampil, satu tombol Cetak PDF', async () => {
  const cetak = vi.spyOn(window, 'print').mockImplementation(() => undefined)
  tampil(['perencana'])
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Perencanaan'])
  const isi = screen.getByRole('group', { name: 'Isi bundel PDF' })
  expect(within(isi).getByRole('checkbox', { name: 'RPD (penggunaan dana)' })).toBeChecked()
  expect(screen.getByText('8/8 dipilih')).toBeInTheDocument()
  // pratinjau langsung tampil tanpa pindah halaman, satu lembar per dokumen
  expect(screen.getByText('Lembar 1/8')).toBeInTheDocument()
  expect(screen.getByText('Pratinjau cetak/rab')).toBeInTheDocument()
  expect(screen.getByText('8 dari 8 lembar ikut dicetak')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Ekspor Excel RAB lengkap' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Cetak PDF' }))
  expect(cetak).toHaveBeenCalledTimes(1)
  cetak.mockRestore()
})

test('chip mengurangi isi bundel; Ikut cetak per lembar; Kosongkan / Centang semua', async () => {
  tampil(['perencana'])
  const isi = screen.getByRole('group', { name: 'Isi bundel PDF' })
  await userEvent.click(within(isi).getByRole('checkbox', { name: 'BOQ' }))
  expect(screen.getByText('7/8 dipilih')).toBeInTheDocument()
  expect(screen.queryByText('Pratinjau cetak/boq')).toBeNull()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Ikut cetak RKS' }))
  expect(screen.getByText('6 dari 7 lembar ikut dicetak')).toBeInTheDocument()
  expect(screen.getByText('Pratinjau cetak/rks').closest('.lembar-lewat')).toHaveClass('no-print')
  await userEvent.click(screen.getByRole('button', { name: 'Centang semua lembar' }))
  expect(screen.getByText('7 dari 7 lembar ikut dicetak')).toBeInTheDocument()
  await userEvent.click(within(isi).getByRole('button', { name: 'Kosongkan' }))
  expect(screen.getByText('0/8 dipilih')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Cetak PDF' })).toBeDisabled()
  await userEvent.click(within(isi).getByRole('button', { name: 'Centang semua' }))
  expect(screen.getByText('8/8 dipilih')).toBeInTheDocument()
})

test('pengawas: tab harian memakai tanggal terpilih; tab mingguan memakai minggu terpilih', async () => {
  tampil(['pengawas'])
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Harian', 'Mingguan', 'Bulanan', 'Akhir', 'Surat & BA'])
  expect(screen.getByLabelText('Tanggal')).toHaveValue('2026-08-05')
  await userEvent.selectOptions(screen.getByLabelText('Tanggal'), '2026-08-04')
  expect(screen.getByText('Pratinjau cetak/harian/2026-08-04')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Buka Laporan harian' })).toHaveAttribute('href', '/proyek/p1/cetak/harian/2026-08-04')
  await userEvent.click(screen.getByRole('tab', { name: 'Mingguan' }))
  await userEvent.click(within(screen.getByRole('group', { name: 'Isi bundel PDF' })).getByRole('checkbox', { name: /fasilitator/ }))
  expect(screen.getAllByText(/^Pratinjau cetak\/mingguan\/\d+$/)).toHaveLength(1)
})

test('admin: tab Surat & BA memuat panel nomor surat dan BA CCO; tab Keuangan per bulan', async () => {
  tampil(['admin'])
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Bulanan', 'Surat & BA', 'Keuangan'])
  await userEvent.click(screen.getByRole('tab', { name: 'Surat & BA' }))
  expect(screen.getByText('Panel nomor surat')).toBeInTheDocument()
  expect(within(screen.getByRole('group', { name: 'Isi bundel PDF' })).getByRole('checkbox', { name: 'BA CCO CCO-01' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('tab', { name: 'Keuangan' }))
  const daftar = screen.getByRole('group', { name: 'Isi bundel PDF' })
  expect(within(daftar).getByRole('checkbox', { name: 'Buku bank' })).toBeChecked()
  expect(screen.getByRole('link', { name: 'Buka Buku bank' })).toHaveAttribute('href', '/proyek/p1/keuangan/cetak/buku/bank/2026-08')
})
