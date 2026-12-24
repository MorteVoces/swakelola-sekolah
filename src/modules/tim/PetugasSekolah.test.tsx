import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import type { Pegangan } from './petugas-core'
import { PetugasSekolah } from './PetugasSekolah'

vi.mock('../proyek/api', () => ({ useDaftarProyek: () => ({ data: [{ id: 'a', nama_sekolah: 'SDN Satu', npsn: '1' }, { id: 'b', nama_sekolah: 'SMPN Dua', npsn: '2' }, { id: 'z', nama_sekolah: 'SD Arsip', npsn: '3', diarsipkan_pada: 'x' }] }) }))
vi.mock('./api', () => ({
  usePenugasanSemua: () => ({ data: [{ proyek_id: 'a', pengguna_id: 'w', jabatan: 'pengawas' }] }),
  useAnggotaKantor: () => ({ data: [{ id: 'w', nama: 'Budi', aktif: true }, { id: 'r', nama: 'Rani', aktif: true }, { id: 'x', nama: 'Nonaktif', aktif: false }, { id: 't', nama: 'Rama', aktif: true, team_leader: true }] }),
}))
const susun = vi.fn(async () => undefined)
const onSeret = vi.fn()
const tampil = (x: { pilihan?: string; seret?: Pegangan } = {}) => render(<PetugasSekolah pilihan={x.pilihan ?? null} seret={x.seret ?? null} onSeret={onSeret} susun={susun} />)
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
  expect(susun).toHaveBeenCalledWith([{ proyek_id: 'a', pengguna_id: 'r', jabatan: 'pengawas' }], [{ proyek_id: 'a', pengguna_id: 'w', jabatan: 'pengawas' }], 'Pengawas SDN Satu diperbarui')
})

test('tugaskan satu orang ke semua sekolah sekaligus, yang sudah bertugas dilewati', async () => {
  tampil()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih semua sekolah' }))
  expect(screen.getByText('2 sekolah dipilih')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Tugaskan' }))
  expect(screen.getByText('Pilih orangnya dulu')).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('Orang'), 'w')
  await userEvent.click(screen.getByRole('button', { name: 'Tugaskan' }))
  expect(susun).toHaveBeenCalledWith([{ proyek_id: 'b', pengguna_id: 'w', jabatan: 'pengawas' }], [], 'Budi jadi pengawas 1 sekolah')
  await waitFor(() => expect(screen.queryByText('2 sekolah dipilih')).toBeNull())
})

const T = (proyek_id: string, pengguna_id: string, jabatan: string) => ({ proyek_id, pengguna_id, jabatan })
const kotak = (nama: RegExp) => screen.getByRole('button', { name: nama }).closest('.kotak-tugas')!

test('orang yang diketuk ditaruh dengan mengetuk kotak tugas', async () => {
  tampil({ pilihan: 'r' })
  await userEvent.click(screen.getByRole('button', { name: 'Tugaskan Rani sebagai admin SMPN Dua' }))
  expect(susun).toHaveBeenCalledWith([T('b', 'r', 'admin')], [], 'Rani jadi admin SMPN Dua')
})

test('menyeret dari kotak lain memindahkan; menyeret Team Leader tidak diterima', () => {
  const { unmount } = tampil({ seret: { id: 'w', asal: { proyek_id: 'a', pengguna_id: 'w', jabatan: 'pengawas' } } })
  fireEvent.drop(kotak(/^Atur pengawas SMPN Dua/))
  expect(susun).toHaveBeenCalledWith([T('b', 'w', 'pengawas')], [T('a', 'w', 'pengawas')], 'Budi dipindah jadi pengawas SMPN Dua')
  unmount(); susun.mockClear()
  tampil({ seret: { id: 't' } })
  fireEvent.drop(kotak(/^Atur pengawas SMPN Dua/))
  expect(susun).not.toHaveBeenCalled()
})

test('menaruh di sekolah yang dicentang mengisi semua yang dicentang; tombol silang melepas; saring belum lengkap', async () => {
  tampil({ seret: { id: 'r' } })
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih semua sekolah' }))
  fireEvent.drop(kotak(/^Atur perencana SDN Satu/))
  expect(susun).toHaveBeenCalledWith([T('a', 'r', 'perencana'), T('b', 'r', 'perencana')], [], 'Rani jadi perencana 2 sekolah')
  await userEvent.click(screen.getByRole('button', { name: 'Lepas Budi dari pengawas SDN Satu' }))
  expect(susun).toHaveBeenLastCalledWith([], [T('a', 'w', 'pengawas')], 'Budi dilepas dari pengawas SDN Satu')
  expect(screen.getByRole('button', { name: 'Belum lengkap (2)' })).toBeInTheDocument()
})
