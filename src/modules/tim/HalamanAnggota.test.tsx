import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, type Mock } from 'vitest'
import { HalamanAnggota } from './HalamanAnggota'
import * as api from './api'

vi.mock('./api', () => ({
  daftarAnggotaKantor: vi.fn().mockResolvedValue([]),
  useAnggotaKantor: vi.fn(() => ({ data: [], isLoading: false, isError: false })),
  tambahAnggota: vi.fn(),
  setAktif: vi.fn(),
  setPeranUtama: vi.fn().mockResolvedValue(undefined),
  setTeamLeader: vi.fn().mockResolvedValue(undefined),
  gantiPetugas: vi.fn().mockResolvedValue(1),
  useAktivitasAnggota: () => ({ data: new Map([['w', '2026-12-01T00:00:00Z']]) }),
  usePenugasanSemua: () => ({ data: [{ proyek_id: 'a', pengguna_id: 'w', jabatan: 'pengawas' }] }),
  aturSandi: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('./TimBawaan', () => ({ TimBawaan: () => null }))
vi.mock('./PetugasSekolah', () => ({ PetugasSekolah: () => null }))
vi.mock('../proyek/api', () => ({ useDaftarProyek: () => ({ data: [{ id: 'a' }] }) }))
vi.mock('../../auth/useSesi', () => ({
  useSesi: () => ({ status: 'masuk', pengguna: { id: 'tl', team_leader: true, nama: 'TL' }, pesan: null, keluar: vi.fn() }),
}))

function tampil() {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><HalamanAnggota /></MemoryRouter></QueryClientProvider>)
}

const pilihMenu = async (nama: string, aksi: string) => { await userEvent.click(screen.getByRole('button', { name: `Menu ${nama}` })); await userEvent.click(screen.getByRole('menuitem', { name: aksi })) }

test('menambah anggota memanggil tambahAnggota dengan isian form', async () => {
  const u = userEvent.setup()
  ;(api.tambahAnggota as Mock).mockResolvedValue(undefined)
  tampil()
  await u.click(screen.getByRole('button', { name: 'Tambah anggota' }))
  await u.click(screen.getByRole('radio', { name: 'Pengawas' }))
  await u.type(screen.getByLabelText(/Nama/), 'Rina')
  await u.type(screen.getByLabelText(/Email/), 'rina@contoh.id')
  await u.type(screen.getByLabelText(/Kata sandi sementara/), 'rahasia123')
  await u.click(screen.getByRole('button', { name: 'Simpan anggota' }))
  await waitFor(() =>
    expect(api.tambahAnggota).toHaveBeenCalledWith({ nama: 'Rina', email: 'rina@contoh.id', passwordSementara: 'rahasia123', jabatan: 'pengawas' }),
  )
  expect(await screen.findByText('Rina ditambahkan. Berikan kata sandi sementara kepadanya.')).toBeInTheDocument()
})

test('pesan galat dari server ditampilkan', async () => {
  const u = userEvent.setup()
  ;(api.tambahAnggota as Mock).mockRejectedValue(new Error('Email sudah terdaftar'))
  tampil()
  await u.click(screen.getByRole('button', { name: 'Tambah anggota' }))
  await u.click(screen.getByRole('radio', { name: 'Pengawas' }))
  await u.type(screen.getByLabelText(/Nama/), 'Rina')
  await u.type(screen.getByLabelText(/Email/), 'rina@contoh.id')
  await u.type(screen.getByLabelText(/Kata sandi sementara/), 'rahasia123')
  await u.click(screen.getByRole('button', { name: 'Simpan anggota' }))
  expect(await screen.findByText('Email sudah terdaftar')).toBeInTheDocument()
})

test('Team Leader memberi kata sandi sementara baru; sesama Team Leader tidak bisa diatur', async () => {
  ;(api.useAnggotaKantor as Mock).mockReturnValue({ isLoading: false, isError: false, data: [
    { id: 'tl', nama: 'TL', email: 'tl@uji.id', team_leader: true, aktif: true }, { id: 'r', nama: 'Rina', email: 'r@uji.id', team_leader: false, aktif: true }] })
  tampil()
  expect(screen.queryByRole('button', { name: 'Menu TL' })).toBeNull()
  await pilihMenu('Rina', 'Atur kata sandi')
  await userEvent.type(screen.getByLabelText('Kata sandi sementara baru'), 'pendek')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan kata sandi' }))
  expect(screen.getByText('Minimal 8 karakter')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Kata sandi sementara baru'), '-jadi-panjang')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan kata sandi' }))
  expect(api.aturSandi).toHaveBeenCalledWith('r', 'pendek-jadi-panjang')
  expect(await screen.findByText(/Kata sandi Rina sudah diganti/)).toBeInTheDocument()
})

test('anggota: beban dan aktivitas terlihat, tugasnya bisa dipindah, dan bisa dijadikan Team Leader', async () => {
  ;(api.useAnggotaKantor as Mock).mockReturnValue({ data: [{ id: 'w', nama: 'Budi', email: 'b@x', aktif: true, team_leader: false }, { id: 'r', nama: 'Rani', email: 'r@x', aktif: true, team_leader: false }] })
  const c = vi.spyOn(window, 'confirm').mockReturnValue(true)
  tampil()
  expect(screen.getByRole('button', { name: 'Pilih Budi, 1 sekolah' }).closest('li')).toHaveAttribute('title', 'b@x · Terakhir mengisi 1 Desember 2026')
  expect(within(screen.getByRole('region', { name: 'Pengawas' })).getByText('Budi')).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Belum ada peran' })).getByText('Rani')).toBeInTheDocument()
  await pilihMenu('Budi', 'Ganti dengan orang lain')
  await userEvent.selectOptions(screen.getByLabelText('Pengganti'), 'r')
  await userEvent.click(screen.getByRole('button', { name: 'Pindahkan tugas' }))
  await waitFor(() => expect(api.gantiPetugas).toHaveBeenCalledWith('w', 'r'))
  expect(await screen.findByText('Tugas Budi sudah dipindah ke Rani.')).toBeInTheDocument()
  await pilihMenu('Rani', 'Jadikan Team Leader')
  await waitFor(() => expect(api.setTeamLeader).toHaveBeenCalledWith('r', true))
  await pilihMenu('Budi', 'Nonaktifkan')
  expect(c).toHaveBeenLastCalledWith(expect.stringContaining('masih bertugas di 1 sekolah'))
  c.mockRestore()
})

test('peran utama bisa diberikan tanpa proyek: lewat menu, atau menyeret ke kelompok peran', async () => {
  ;(api.useAnggotaKantor as Mock).mockReturnValue({ data: [{ id: 'r', nama: 'Rani', email: 'r@x', aktif: true, team_leader: false }] })
  tampil()
  await pilihMenu('Rani', 'Peran utama')
  await userEvent.click(screen.getByRole('menuitem', { name: 'Perencana' }))
  await waitFor(() => expect(api.setPeranUtama).toHaveBeenCalledWith('r', 'perencana'))
  fireEvent.dragStart(screen.getByRole('button', { name: /^Pilih Rani/ }).closest('li')!, { dataTransfer: { setData: vi.fn() } })
  const admin = await screen.findByRole('region', { name: 'Admin' })
  await waitFor(() => expect(admin).toHaveClass('is-terima'))
  fireEvent.drop(admin)
  await waitFor(() => expect(api.setPeranUtama).toHaveBeenLastCalledWith('r', 'admin'))
})
