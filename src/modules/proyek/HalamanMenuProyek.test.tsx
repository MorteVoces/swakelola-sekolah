import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { HalamanMenuProyek } from './HalamanMenuProyek'
import { HalamanInfoProyek } from './HalamanInfoProyek'
import * as berkas from './api-berkas'
import { useSesi } from '../../auth/useSesi'

const proyek = {
  id: 'p1', nama_sekolah: 'SD Negeri Tegallega 2', npsn: '20219102', jenjang: 'SD', tahun_anggaran: 2026, nilai_bantuan: 300_000_000,
  kabupaten: 'Kota Bogor', provinsi: 'Jawa Barat', tanggal_mulai: '2026-08-24', durasi_hari: 120, status_rab: 'disahkan',
  logo_path: null, kop_instansi: 'PEMERINTAH KOTA BOGOR', telepon: null, email: null, diubah_pada: 'x',
}
vi.mock('./api', async (asli) => ({
  ...(await asli<typeof import('./api')>()),
  useProyek: () => ({ isLoading: false, data: { proyek, pejabat: [{ id: 'j1', proyek_id: 'p1', peran: 'kepala_sekolah', nama: 'Hj. Nining', nip: null }] } }),
}))
const ringkasan = vi.hoisted(() => ({ data: undefined as unknown }))
vi.mock('../dashboard/RingkasanProyek', () => ({ useRingkasanProyek: () => ({ data: ringkasan.data }) }))
vi.mock('../pengawasan/api-pengawasan', async (asli) => ({ ...(await asli<object>()), usePengawasan: () => ({ data: { harian: [
  ...Array.from({ length: 7 }, (_, i) => ({ id: `h${i}`, tanggal: `2026-09-0${i + 1}`, cuaca_pagi: 'cerah', catatan: `Catatan ${i + 1}` })),
], tenaga: [{ laporan_id: 'h6', jenis: 'tukang', jumlah: 4 }, { laporan_id: 'h6', jenis: 'pekerja', jumlah: 6 }], kegiatan: [] } }) }))
vi.mock('../tim/PanelPenugasan', () => ({ PanelPenugasan: () => <div>Tim proyek</div> }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: () => [] }))
vi.mock('../../auth/useSesi', () => ({ useSesi: vi.fn() }))
vi.mock('./api-berkas', () => ({ useUrlBerkas: () => ({ data: undefined }), gantiLogo: vi.fn(), simpanKop: vi.fn() }))

function tampil(el: React.ReactElement, path: string, pola: string, tl = true) {
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u', team_leader: tl } })
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><Routes><Route path={pola} element={el} /></Routes></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => vi.clearAllMocks())

test('membuka proyek menampilkan Dashboard & Kurva-S ala Rumpaka, bukan formulir', () => {
  ringkasan.data = {
    ring: { rencana: [10, 20, 30, 40, 50], realisasi: [8, 18, 25, 35.5, 0], mingguSekarang: 4, rencanaSekarang: 40, progresFisik: 35.5, deviasi: -4.5, nMinggu: 5 },
    dok: { persen: 60 }, kas: { masuk: 210_000_000, keluar: 150_000_000, saldo: 60_000_000 }, peringatan: ['Terlambat 4,5%'],
  }
  tampil(<HalamanMenuProyek />, '/proyek/p1', '/proyek/:id')
  expect(screen.getByRole('heading', { name: 'Dashboard & Kurva-S' })).toBeInTheDocument()
  expect(screen.getByText(/SD Negeri Tegallega 2/)).toBeInTheDocument()
  expect(screen.queryByLabelText('Nama sekolah *')).toBeNull()
  const kartu = (judul: string) => screen.getByRole('heading', { name: judul }).closest('.card') as HTMLElement
  expect(within(kartu('Progres rencana')).getByText('40%')).toBeInTheDocument()
  expect(within(kartu('Progres rencana')).getByText('Minggu ke-4')).toBeInTheDocument()
  expect(within(kartu('Realisasi fisik')).getByText('35,5%')).toBeInTheDocument()
  expect(within(kartu('Deviasi progres')).getByText('-4,5%')).toBeInTheDocument()
  expect(within(kartu('Deviasi progres')).getByText('Terlambat dari jadwal')).toBeInTheDocument()
  expect(within(kartu('Log pengawasan')).getByText('7')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Kurva S rencana dan realisasi' })).toBeInTheDocument()
  expect(within(kartu('Keuangan proyek')).getByText('Rp 60.000.000')).toBeInTheDocument()
  expect(within(kartu('Keuangan proyek')).getByText('Terlambat 4,5%')).toBeInTheDocument()
  const riwayat = kartu('Riwayat laporan harian')
  expect(within(riwayat).getAllByRole('row').slice(1).map((r) => r.querySelector('td')?.textContent)).toEqual(
    ['7 September 2026', '6 September 2026', '5 September 2026', '4 September 2026', '3 September 2026'])
  expect(within(riwayat).getAllByRole('row')[1]).toHaveTextContent('10 orang')
  expect(within(riwayat).getByRole('link', { name: 'Laporan baru' })).toHaveAttribute('href', '/proyek/p1/harian?isi=hari-ini')
})

test('dashboard proyek: ringkasan belum siap tampil kerangka, bukan angka kosong', () => {
  ringkasan.data = undefined
  tampil(<HalamanMenuProyek />, '/proyek/p1', '/proyek/:id')
  expect(screen.getAllByLabelText('Memuat ringkasan').length).toBeGreaterThan(0)
})

test('info proyek: TL menyimpan kop surat; tidak ada unggah tanda tangan (tanda tangan basah)', async () => {
  ;(berkas.simpanKop as Mock).mockResolvedValue(undefined)
  tampil(<HalamanInfoProyek />, '/proyek/p1/info', '/proyek/:id/info')
  const telp = screen.getByLabelText('Telepon')
  await userEvent.type(telp, '0251-8321')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan kop' }))
  await waitFor(() => expect(berkas.simpanKop).toHaveBeenCalledWith('p1', { kop_instansi: 'PEMERINTAH KOTA BOGOR', telepon: '0251-8321', email: '' }))
  expect(screen.queryByLabelText(/^Tanda tangan/)).toBeNull()
  expect(screen.queryByRole('heading', { name: /Tanda tangan/ })).toBeNull()
})

test('info proyek: berkas bukan gambar ditolak dengan pesan di bawah field, tanpa unggah', async () => {
  tampil(<HalamanInfoProyek />, '/proyek/p1/info', '/proyek/:id/info')
  await userEvent.upload(screen.getByLabelText('Logo sekolah'), new File(['x'], 'logo.pdf', { type: 'application/pdf' }), { applyAccept: false })
  expect(await screen.findByText('Pilih gambar PNG, JPG, atau WebP.')).toBeInTheDocument()
  expect(berkas.gantiLogo).not.toHaveBeenCalled()
})

test('info proyek: anggota bukan TL hanya melihat, tanpa kontrol unggah', () => {
  tampil(<HalamanInfoProyek />, '/proyek/p1/info', '/proyek/:id/info', false)
  expect(screen.queryByLabelText('Logo sekolah')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Simpan kop' })).toBeNull()
  expect(screen.queryByLabelText('Tanda tangan Kepala Sekolah')).toBeNull()
})

test('grafik interaktif progres per menu di dashboard', () => {
  ringkasan.data = {
    ring: { rencana: [10, 20], realisasi: [8, 18], mingguSekarang: 2, rencanaSekarang: 20, progresFisik: 18, deviasi: -2, nMinggu: 2 },
    dok: { persen: 60 }, kas: { masuk: 0, keluar: 0, saldo: 0 }, peringatan: [],
    perMenu: [{ id: 'm1', nama: 'Ruang Kelas', progres: 75 }, { id: 'm2', nama: 'Toilet', progres: 0 }],
  }
  tampil(<HalamanMenuProyek />, '/proyek/p1', '/proyek/:id')
  const g = screen.getByRole('figure', { name: 'Progres per menu' })
  expect(within(g).getByRole('button', { name: 'Ruang Kelas: Realisasi 75%' })).toBeInTheDocument()
})
