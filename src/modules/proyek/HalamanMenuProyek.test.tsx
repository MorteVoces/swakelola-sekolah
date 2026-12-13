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
vi.mock('../dashboard/RingkasanProyek', () => ({ useRingkasanProyek: () => ({ data: undefined }) }))
vi.mock('../tim/PanelPenugasan', () => ({ PanelPenugasan: () => <div>Tim proyek</div> }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: () => [] }))
vi.mock('../../auth/useSesi', () => ({ useSesi: vi.fn() }))
vi.mock('./api-berkas', () => ({ useUrlBerkas: () => ({ data: undefined }), gantiLogo: vi.fn(), gantiTtd: vi.fn(), simpanKop: vi.fn() }))

function tampil(el: React.ReactElement, path: string, pola: string, tl = true) {
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u', team_leader: tl } })
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><Routes><Route path={pola} element={el} /></Routes></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => vi.clearAllMocks())

test('membuka proyek menampilkan menu utama dulu, bukan formulir', () => {
  tampil(<HalamanMenuProyek />, '/proyek/p1', '/proyek/:id')
  expect(screen.getByRole('heading', { name: 'SD Negeri Tegallega 2' })).toBeInTheDocument()
  expect(screen.queryByLabelText('Nama sekolah *')).toBeNull()
  const nav = screen.getByRole('navigation', { name: 'Menu proyek' })
  const tautan = within(nav).getAllByRole('link').map((a) => [a.querySelector('.menu-judul')?.textContent, a.getAttribute('href')])
  expect(tautan.slice(0, 5)).toEqual([
    ['RAB', '/proyek/p1/rab'], ['Kurva S & jadwal', '/proyek/p1/jadwal'], ['Dokumen', '/proyek/p1/laporan'],
    ['Galeri foto', '/proyek/p1/galeri'], ['Kop & info proyek', '/proyek/p1/info'],
  ])
  expect(tautan.map((t) => t[1])).toEqual(expect.arrayContaining(['/proyek/p1/harian', '/proyek/p1/mc0', '/proyek/p1/cco', '/proyek/p1/keuangan']))
})

test('info proyek: TL menyimpan kop surat dan mengunggah tanda tangan pejabat yang sudah ada', async () => {
  ;(berkas.simpanKop as Mock).mockResolvedValue(undefined)
  ;(berkas.gantiTtd as Mock).mockResolvedValue(undefined)
  tampil(<HalamanInfoProyek />, '/proyek/p1/info', '/proyek/:id/info')
  const telp = screen.getByLabelText('Telepon')
  await userEvent.type(telp, '0251-8321')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan kop' }))
  await waitFor(() => expect(berkas.simpanKop).toHaveBeenCalledWith('p1', { kop_instansi: 'PEMERINTAH KOTA BOGOR', telepon: '0251-8321', email: '' }))

  const f = new File(['x'], 'ttd.png', { type: 'image/png' })
  await userEvent.upload(screen.getByLabelText('Tanda tangan Kepala Sekolah'), f)
  await waitFor(() => expect(berkas.gantiTtd).toHaveBeenCalledWith('p1', 'kepala_sekolah', f, null))
  // Pejabat yang belum diisi tidak punya tombol unggah
  expect(screen.queryByLabelText('Tanda tangan Bendahara')).toBeNull()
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
