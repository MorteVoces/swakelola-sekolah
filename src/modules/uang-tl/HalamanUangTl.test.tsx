import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { HalamanUangTl } from './HalamanUangTl'
import { hapusUang, simpanUang } from './api-uang-tl'

const sesi = vi.hoisted(() => ({ tl: true }))
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u', team_leader: sesi.tl } }) }))
vi.mock('../proyek/api', () => ({ useDaftarProyek: () => ({ data: [{ id: 'a', nama_sekolah: 'SDN Satu' }, { id: 'b', nama_sekolah: 'SMPN Dua' }] }) }))
vi.mock('../tim/api', () => ({ useAnggotaKantor: () => ({ data: [{ id: 'u', nama: 'Rama' }] }) }))
vi.mock('./api-uang-tl', () => {
  const U = (id: string, proyek_id: string, jenis: string, nominal: number, uraian: string) => ({ id, proyek_id, jenis, nominal, uraian, tanggal: '2026-12-01', pihak: '', bukti_path: null, bukti_nama: '', dibuat_oleh: 'u', dibuat_pada: `2026-12-0${id}` })
  return { useUangTl: () => ({ data: [U('1', 'a', 'masuk', 5_000_000, 'Titipan'), U('2', 'a', 'keluar', 1_000_000, 'Bensin'), U('3', 'b', 'keluar', 250_000, 'Fotokopi')] }), simpanUang: vi.fn(async () => undefined), hapusUang: vi.fn(async () => undefined), urlBukti: vi.fn() }
})
const tampil = (ke = '/keuangan') => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[ke]}><HalamanUangTl /></MemoryRouter></QueryClientProvider>)
beforeEach(() => { vi.clearAllMocks(); sesi.tl = true })

test('jumlah semua proyek dan per proyek; memilih proyek menyaring daftar dan jumlahnya', async () => {
  tampil()
  expect(within(screen.getByLabelText('Jumlah semua proyek')).getByText('Rp 3.750.000,00')).toBeInTheDocument()
  expect(within(screen.getByRole('table', { name: 'Uang per proyek' })).getByRole('row', { name: /SDN Satu/ })).toHaveTextContent('4.000.000,00')
  await userEvent.click(screen.getByRole('button', { name: 'SDN Satu' }))
  expect(within(screen.getByLabelText('Jumlah SDN Satu')).getByText('Rp 4.000.000,00')).toBeInTheDocument()
  expect(within(screen.getByRole('table', { name: 'Catatan uang' })).queryByText('Fotokopi')).toBeNull()
})

test('catat uang dari tautan proyek: proyek sudah terpilih, galat di bawah kolom, lalu tersimpan', async () => {
  tampil('/keuangan?proyek=b')
  await userEvent.click(screen.getByRole('button', { name: 'Catat uang' }))
  const d = within(screen.getByRole('dialog', { name: 'Catat uang' }))
  expect(d.getByLabelText('Proyek')).toHaveValue('b')
  await userEvent.click(d.getByRole('button', { name: 'Simpan' }))
  expect(d.getByText('Isi nominal lebih dari 0')).toBeInTheDocument()
  expect(simpanUang).not.toHaveBeenCalled()
  await userEvent.click(d.getByLabelText('Uang masuk'))
  await userEvent.type(d.getByLabelText('Nominal (Rp)'), '750000')
  await userEvent.type(d.getByLabelText('Keterangan'), 'Uang jalan')
  await userEvent.click(d.getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(simpanUang).toHaveBeenCalledWith(expect.objectContaining({ proyek_id: 'b', jenis: 'masuk', nominal: 750_000, uraian: 'Uang jalan' }), null, undefined))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

test('hapus ditanya dulu', async () => {
  const c = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Hapus Bensin' }))
  expect(hapusUang).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Hapus Bensin' }))
  expect(hapusUang).toHaveBeenCalledWith(expect.objectContaining({ id: '2' }))
  c.mockRestore()
})

test('selain Team Leader tidak melihat isinya', () => {
  sesi.tl = false
  tampil()
  expect(screen.getByText('Halaman ini hanya untuk Team Leader.')).toBeInTheDocument()
  expect(screen.queryByText('Bensin')).toBeNull()
})
