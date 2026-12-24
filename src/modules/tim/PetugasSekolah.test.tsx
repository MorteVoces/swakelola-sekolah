import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { ubahPetugas } from './api'
import { PetugasSekolah } from './PetugasSekolah'

vi.mock('../proyek/api', () => ({ useDaftarProyek: () => ({ data: [{ id: 'a', nama_sekolah: 'SDN Satu', npsn: '1' }, { id: 'b', nama_sekolah: 'SMPN Dua', npsn: '2' }, { id: 'z', nama_sekolah: 'SD Arsip', npsn: '3', diarsipkan_pada: 'x' }] }) }))
vi.mock('./api', () => ({
  ubahPetugas: vi.fn(async () => undefined),
  usePenugasanSemua: () => ({ data: [{ proyek_id: 'a', pengguna_id: 'w', jabatan: 'pengawas' }] }),
  useAnggotaKantor: () => ({ data: [{ id: 'w', nama: 'Budi', aktif: true }, { id: 'r', nama: 'Rani', aktif: true }, { id: 'x', nama: 'Nonaktif', aktif: false }, { id: 't', nama: 'Rama', aktif: true, team_leader: true }] }),
}))
const tampil = () => render(<QueryClientProvider client={new QueryClient()}><PetugasSekolah /></QueryClientProvider>)
beforeEach(() => vi.clearAllMocks())

test('ganti pengawas satu sekolah; hanya anggota aktif bukan Team Leader yang bisa dipilih', async () => {
  tampil()
  expect(screen.queryByText('SD Arsip')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Atur pengawas SDN Satu: Budi' }))
  const d = within(screen.getByRole('dialog', { name: 'Pengawas SDN Satu' }))
  expect(d.getAllByRole('checkbox')).toHaveLength(2)
  await userEvent.click(d.getByRole('checkbox', { name: /Budi/ }))
  await userEvent.click(d.getByRole('checkbox', { name: /Rani/ }))
  await userEvent.click(d.getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(ubahPetugas).toHaveBeenCalledWith([{ proyek_id: 'a', pengguna_id: 'r', jabatan: 'pengawas' }], [{ proyek_id: 'a', pengguna_id: 'w', jabatan: 'pengawas' }]))
})

test('tugaskan satu orang ke semua sekolah sekaligus, yang sudah bertugas dilewati', async () => {
  tampil()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih semua sekolah' }))
  expect(screen.getByText('2 sekolah dipilih')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Tugaskan' }))
  expect(screen.getByText('Pilih orangnya dulu')).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('Orang'), 'w')
  await userEvent.click(screen.getByRole('button', { name: 'Tugaskan' }))
  await waitFor(() => expect(ubahPetugas).toHaveBeenCalledWith([{ proyek_id: 'b', pengguna_id: 'w', jabatan: 'pengawas' }], []))
  await waitFor(() => expect(screen.queryByText('2 sekolah dipilih')).toBeNull())
})
