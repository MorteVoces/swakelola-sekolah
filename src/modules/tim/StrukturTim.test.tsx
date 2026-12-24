import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { HalamanTim } from './StrukturTim'

const sesi = { id: 'w', nama: 'Budi', aktif: true, team_leader: false }
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: sesi }) }))
vi.mock('../proyek/api', () => ({ useDaftarProyek: () => ({ data: [{ id: 'a', nama_sekolah: 'SDN Satu' }, { id: 'b', nama_sekolah: 'SMPN Dua' }] }) }))
vi.mock('./api', () => ({
  usePenugasanSemua: () => ({ data: [{ proyek_id: 'a', pengguna_id: 'w', jabatan: 'pengawas' }, { proyek_id: 'b', pengguna_id: 's', jabatan: 'admin' }] }),
  useAnggotaKantor: () => ({ data: [sesi, { id: 's', nama: 'Sari', aktif: true }, { id: 't', nama: 'Rama', aktif: true, team_leader: true }] }),
}))

test('anggota melihat tugasnya sendiri, struktur tim, dan rincian tugas tiap peran', async () => {
  render(<MemoryRouter><HalamanTim /></MemoryRouter>)
  expect(within(screen.getByRole('region', { name: 'Tugas Anda' })).getByRole('link', { name: 'Buka SDN Satu' })).toHaveAttribute('href', '/proyek/a')
  const bagan = within(screen.getByRole('region', { name: 'Diagram organisasi' }))
  const pengawas = within(bagan.getByRole('group', { name: 'Pengawas' }))
  expect(pengawas.getByText('Budi (Anda)')).toBeInTheDocument()
  expect(within(bagan.getByRole('group', { name: 'Team Leader' })).getByText('Rama')).toBeInTheDocument()
  const tugas = within(screen.getByRole('article', { name: 'Tugas Pengawas' }))
  expect(tugas.getByText('Peran Anda')).toBeInTheDocument()
  expect(tugas.getByText('Mengisi laporan harian dan mingguan')).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('Sekolah'), 'b')
  expect(pengawas.getByText('Belum ada petugas')).toBeInTheDocument()
  expect(within(bagan.getByRole('group', { name: 'Admin' })).getByText('Sari')).toBeInTheDocument()
})
