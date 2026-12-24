import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { ToastProvider } from '../../layout/Toast'
import { HalamanKerusakan } from './HalamanKerusakan'
import * as api from './api-form-kerusakan'
import { ISIAN_CONTOH } from './form-kerusakan-contoh'

const data = vi.hoisted(() => ({ menu: [] as unknown[], form: [] as unknown[], lama: [] as unknown[], jabatan: ['perencana'], hp: false }))
vi.mock('./api-form-kerusakan', async (asli) => ({ ...(await asli<object>()), useFormKerusakan: () => ({ isLoading: false, data: data.form }), simpanFormKerusakan: vi.fn(), hapusFormKerusakan: vi.fn(), unggahSketsa: vi.fn() }))
vi.mock('./api-kerusakan', () => ({ useKerusakan: () => ({ isLoading: false, data: data.lama }), simpanKerusakan: vi.fn() }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ isLoading: false, data: { menu: data.menu, item: [], komponen: [] } }) }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { proyek: { id: 'p1', nama_sekolah: 'SDN 1', npsn: '20255780', kabupaten: 'Bogor' }, pejabat: [] } }) }))
vi.mock('../proyek/api-berkas', () => ({ useUrlBerkas: (p: string | null) => ({ data: p ? `https://berkas.test/${p}` : undefined }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: () => data.jabatan }))
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u', nama: 'Ir. Survei', team_leader: false } }) }))
vi.mock('../../layout/useLayarHp', () => ({ useLayarHp: () => data.hp }))

const menu = (id: string, kategori: string, nama: string, urutan: number) => ({ id, proyek_id: 'p1', urutan, kategori, nama, jumlah: 1, satuan: 'Ruang' })
const form = (id: string, menu_id: string, lantai: number, x: object = {}) => ({ id, proyek_id: 'p1', menu_id, lantai, tanggal_survei: '2026-09-30', identitas: { nama_bangunan: 'Gedung B' }, isian: ISIAN_CONTOH, sketsa_path: null, ...x })
const simpan = api.simpanFormKerusakan as Mock
beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(data, { menu: [menu('m1', 'rehabilitasi', 'Gedung B', 1), menu('m2', 'bangun_baru', 'Kelas baru', 2)], form: [], lama: [], jabatan: ['perencana'], hp: false })
})
const tampil = (cari = '') => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/proyek/p1/kerusakan${cari}`]}><ToastProvider><Routes><Route path="/proyek/:id/kerusakan" element={<HalamanKerusakan />} /></Routes></ToastProvider></MemoryRouter></QueryClientProvider>)
const hasil = () => screen.getByRole('region', { name: 'Hasil penilaian' })

test('contoh Excel: hasil, alasan, dan peringatan janggal tampil; bangunan baru tidak ikut', () => {
  data.form = [form('f1', 'm1', 1)]
  tampil()
  expect(hasil()).toHaveTextContent('Rusak berat')
  expect(hasil()).toHaveTextContent('16 dari 16 komponen, nilai 47,36%')
  expect(hasil()).toHaveTextContent('Penyumbang terbesar: Dinding / Partisi 9,62%')
  expect(screen.getByRole('status', { name: 'Perlu diperiksa lagi' })).toHaveTextContent('Atap 100%')
  expect(screen.getByTestId('tingkat-kolom')).toHaveTextContent('27%')
  expect(screen.queryByRole('button', { name: 'Kelas baru' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Cetak form ini' })).toHaveAttribute('href', '/proyek/p1/cetak/kerusakan/f1')
})

test('form kosong belum punya kesimpulan; volume kurang dilengkapi satu tombol; tersimpan otomatis untuk lantai itu', async () => {
  tampil()
  expect(hasil()).toHaveTextContent('Belum lengkap')
  await userEvent.type(screen.getByLabelText('Volume Kolom'), '18')
  await userEvent.type(screen.getByLabelText('Ringan Kolom'), '8')
  expect(screen.getByText('Kurang 10 unit')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Sisanya tidak rusak: Kolom' }))
  expect(screen.getByLabelText('Tidak rusak Kolom')).toHaveValue('10')
  await userEvent.selectOptions(screen.getByLabelText('Kondisi Pondasi & Sloof'), '2')
  expect(hasil()).toHaveTextContent('hasil akhirnya akan rusak berat')
  await waitFor(() => expect(simpan).toHaveBeenCalled(), { timeout: 3000 })
  const [kunci, v] = simpan.mock.calls.at(-1)!
  expect(kunci).toEqual({ proyek_id: 'p1', menu_id: 'm1', lantai: 1 })
  expect(v.identitas).toMatchObject({ nama_bangunan: 'Gedung B', petugas: 'Ir. Survei' })
  expect(v.isian).toMatchObject({ kolom: { volume: 18, kelas: [10, 0, 8, 0, 0, 0, 0] }, pondasi: { pilihan: 2 } })
})

test('persen bisa diisi dalam m²', async () => {
  tampil()
  await userEvent.type(screen.getByLabelText('Luas bangunan (m²)'), '80')
  await userEvent.selectOptions(screen.getByLabelText('Cara isi Plafond'), 'm2')
  expect(screen.getByLabelText('Volume Plafond')).toHaveValue('80')
  await userEvent.type(screen.getByLabelText('Sedang Plafond'), '40')
  expect(screen.getByText('Kurang 40 m²')).toBeInTheDocument()
  expect(screen.getByTestId('tingkat-plafond')).toHaveTextContent('25%')
})

test('Enter pindah ke baris berikutnya di kolom yang sama', () => {
  tampil()
  const kolom = screen.getByLabelText('Sedang Kolom')
  kolom.focus()
  fireEvent.keyDown(kolom, { key: 'Enter' })
  expect(screen.getByLabelText('Sedang Balok')).toHaveFocus()
})

test('tambah lantai memakai identitas lantai sebelumnya; isian bisa disalin dari form lain', async () => {
  data.form = [form('f1', 'm1', 1, { identitas: { nama_bangunan: 'Gedung B', nup: '7', luas: 84 } })]
  const { unmount } = tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Tambah lantai' }))
  expect(simpan).toHaveBeenCalledTimes(1)
  expect(simpan).toHaveBeenCalledWith({ proyek_id: 'p1', menu_id: 'm1', lantai: 2 }, expect.objectContaining({ isian: {}, identitas: expect.objectContaining({ nup: '7', luas: 84 }) }))
  unmount()
  data.form = [form('f1', 'm1', 1), form('f2', 'm1', 2, { isian: {} })]
  tampil('?bangunan=m1&lantai=2')
  expect(hasil()).toHaveTextContent('Belum lengkap')
  await userEvent.selectOptions(screen.getByLabelText('Salin isian komponen dari'), 'f1')
  expect(hasil()).toHaveTextContent('47,36%')
})

test('hapus form bertanya dulu', async () => {
  data.form = [form('f1', 'm1', 1)]
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Hapus form ini' }))
  expect(api.hapusFormKerusakan).not.toHaveBeenCalled()
  await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hapus' }))
  expect(api.hapusFormKerusakan).toHaveBeenCalledWith(expect.objectContaining({ id: 'f1' }))
})

test('sketsa: unggah menampilkan gambar dan ikut tersimpan', async () => {
  ;(api.unggahSketsa as Mock).mockResolvedValue('p1/sketsa-a.webp')
  tampil()
  await userEvent.upload(screen.getByLabelText('Berkas sketsa denah'), new File(['x'], 'denah.jpg', { type: 'image/jpeg' }))
  expect(await screen.findByRole('img', { name: 'Sketsa denah bangunan' })).toHaveAttribute('src', 'https://berkas.test/p1/sketsa-a.webp')
  await waitFor(() => expect(simpan).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ sketsa_path: 'p1/sketsa-a.webp' })), { timeout: 3000 })
})

test('HP: satu komponen per layar, kalimat pondasi dipilih langsung', async () => {
  data.hp = true
  tampil()
  await userEvent.click(screen.getByRole('radio', { name: 'Pondasi diindikasi dalam kondisi baik' }))
  await userEvent.click(screen.getByRole('button', { name: 'Berikutnya' }))
  await userEvent.type(screen.getByLabelText('Volume seluruhnya (unit)'), '6')
  await userEvent.click(screen.getByRole('button', { name: 'Sisanya tidak rusak' }))
  expect(screen.getByLabelText('Tidak rusak (unit)')).toHaveValue('6')
  expect(hasil()).toHaveTextContent('2 dari 16 komponen')
})

test('pengawas hanya membaca; form lama tetap bisa dibuka', () => {
  data.jabatan = ['pengawas']
  data.form = [form('f1', 'm1', 1)]
  data.lama = [{ proyek_id: 'p1', menu_id: 'm1', tanggal_survei: '2026-07-20', kondisi_eksisting: 'Plafon jebol', komponen: [{ nama: 'Plafon', bobot: 100, rusak: 50, keterangan: '' }] }]
  tampil()
  expect(screen.getByLabelText('Volume Kolom')).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Tambah lantai' })).toBeNull()
  expect(screen.getByText('Form lama bangunan ini')).toBeInTheDocument()
  expect(screen.getByText('Plafon jebol')).toBeInTheDocument()
})

test('belum ada bangunan rehabilitasi: dijelaskan cara mengisinya, dengan tautan ke RAB', () => {
  data.menu = [menu('m2', 'bangun_baru', 'Kelas baru', 2)]
  tampil()
  expect(screen.getByRole('link', { name: 'Buka RAB' })).toHaveAttribute('href', '/proyek/p1/rab')
})
