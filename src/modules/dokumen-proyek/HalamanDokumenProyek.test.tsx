import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { HalamanDokumenProyek } from './HalamanDokumenProyek'
import * as api from './api-berkas'
import { useJabatan } from '../tim/useJabatan'
import { useSesi } from '../../auth/useSesi'

vi.mock('./api-berkas', async (asli) => ({ ...(await asli<object>()),
  useBerkas: vi.fn(), unggahBerkas: vi.fn(), ubahBerkas: vi.fn(), hapusBerkasProyek: vi.fn(), urlUnduh: vi.fn(), useFotoEksterior: vi.fn(), pasangFotoEksterior: vi.fn(), ubahNamaBangunan: vi.fn() }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ data: { proyek: { id: 'p1', nama_sekolah: 'SDN 1 Merdeka' }, pejabat: [] } }) }))
vi.mock('../pengawasan/api-foto', () => ({
  useFoto: () => ({ data: [
    { id: 'f1', proyek_id: 'p1', menu_id: null, tahap: 'nol', keterangan: 'Halaman depan', path: 'p1/f1.webp', path_thumb: 'p1/f1-t.webp', dibuat_pada: '2026-07-01T00:00:00Z' },
    { id: 'f2', proyek_id: 'p1', menu_id: null, tahap: 'progres', keterangan: '', path: 'p1/f2.webp', path_thumb: 'p1/f2-t.webp', dibuat_pada: '2026-08-01T00:00:00Z' },
  ] }),
  useUrlTanda: () => ({ data: new Map([['p1/f1-t.webp', 'blob:f1']]) }),
}))
vi.mock('../tim/api', () => ({ useAnggotaKantor: () => ({ data: [{ id: 'u1', nama: 'Budi' }, { id: 'u2', nama: 'Sari' }] }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: vi.fn() }))
vi.mock('../../auth/useSesi', () => ({ useSesi: vi.fn() }))

const B = (id: string, nama: string, folder: string, oleh: string) => ({ id, proyek_id: 'p1', folder, nama, path: `p1/${id}/${nama}`, jenis_mime: 'application/pdf', ukuran_byte: 1536, keterangan: '', dibuat_oleh: oleh, dibuat_pada: '2026-07-01T02:00:00Z' })

function tampil(o: { tl?: boolean; jabatan: string[]; uid?: string; eksterior?: { bangunan: string; sisi: string; foto_id: string }[] }) {
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: o.uid ?? 'u1', team_leader: !!o.tl } })
  ;(useJabatan as Mock).mockReturnValue(o.jabatan)
  ;(api.useBerkas as Mock).mockReturnValue({ isLoading: false, data: [B('b1', 'SK Penetapan.pdf', 'kontrak', 'u1'), B('b2', 'Denah.dwg', 'gambar', 'u2')] })
  ;(api.useFotoEksterior as Mock).mockReturnValue({ data: o.eksterior ?? [] })
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/dokumen']}><Routes><Route path="/proyek/:id/dokumen" element={<HalamanDokumenProyek />} /></Routes></MemoryRouter></QueryClientProvider>)
}
beforeEach(() => vi.clearAllMocks())

test('repositori: daftar berkas per folder, saring folder & cari nama, ukuran dan pengunggah tampil', async () => {
  tampil({ jabatan: ['admin'] })
  const daftar = screen.getByRole('list', { name: 'Daftar berkas' })
  expect(within(daftar).getAllByRole('listitem')).toHaveLength(2)
  expect(within(daftar).getByText('SK Penetapan.pdf').closest('li')).toHaveTextContent('1,5 KB')
  expect(within(daftar).getByText('SK Penetapan.pdf').closest('li')).toHaveTextContent('Budi')
  await userEvent.click(screen.getByRole('button', { name: /Gambar & desain/ }))
  expect(within(daftar).getAllByRole('listitem')).toHaveLength(1)
  expect(within(daftar).getByText('Denah.dwg')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Semua/ }))
  await userEvent.type(screen.getByLabelText('Cari berkas'), 'sk pen')
  expect(within(daftar).getAllByRole('listitem')).toHaveLength(1)
  expect(within(daftar).getByText('SK Penetapan.pdf')).toBeInTheDocument()
})

test('unggah: popup berisi banyak berkas, kategori tertebak per berkas, pilih banyak atur sekaligus, berkas > 20 MB ditolak', async () => {
  ;(api.unggahBerkas as Mock).mockResolvedValue(undefined)
  tampil({ jabatan: ['admin'] })
  await userEvent.click(screen.getByRole('button', { name: 'Unggah berkas' }))
  const dlg = screen.getByRole('dialog', { name: 'Unggah berkas' })
  const pks = new File(['x'], 'PKS.pdf', { type: 'application/pdf' })
  const denah = new File(['x'], 'Denah.dwg', { type: '' })
  const besar = new File(['x'], 'Video.mp4', { type: 'video/mp4' })
  Object.defineProperty(besar, 'size', { value: 21 * 1024 * 1024 })
  await userEvent.upload(within(dlg).getByLabelText('Pilih berkas'), [pks, denah, besar])
  expect(within(dlg).getByLabelText('Kategori PKS.pdf')).toHaveValue('lainnya')
  expect(within(dlg).getByLabelText('Kategori Denah.dwg')).toHaveValue('gambar')
  expect(within(dlg).getByText('Video.mp4 lebih dari 20 MB.')).toBeInTheDocument()
  // pilih semua lalu atur kategori sekaligus, kemudian satu berkas diubah sendiri
  await userEvent.click(within(dlg).getByLabelText('Pilih semua berkas'))
  await userEvent.selectOptions(within(dlg).getByLabelText('Kategori berkas terpilih'), 'kontrak')
  await userEvent.click(within(dlg).getByRole('button', { name: 'Terapkan ke 2 berkas' }))
  expect(within(dlg).getByLabelText('Kategori Denah.dwg')).toHaveValue('kontrak')
  await userEvent.selectOptions(within(dlg).getByLabelText('Kategori Denah.dwg'), 'gambar')
  await userEvent.click(within(dlg).getByRole('button', { name: 'Unggah 2 berkas' }))
  await waitFor(() => expect(api.unggahBerkas).toHaveBeenCalledTimes(2))
  expect(api.unggahBerkas).toHaveBeenCalledWith('p1', pks, 'kontrak')
  expect(api.unggahBerkas).toHaveBeenCalledWith('p1', denah, 'gambar')
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Unggah berkas' })).toBeNull())
})

test('seret berkas dari komputer ke kartu berkas membuka popup unggah berisi berkas itu', () => {
  tampil({ jabatan: ['admin'] })
  const f = new File(['x'], 'RAB final.xlsx', { type: 'application/vnd.ms-excel' })
  fireEvent.drop(screen.getByRole('region', { name: 'Berkas proyek' }), { dataTransfer: { files: [f], types: ['Files'] } })
  const dlg = screen.getByRole('dialog', { name: 'Unggah berkas' })
  expect(within(dlg).getByLabelText('Kategori RAB final.xlsx')).toBeInTheDocument()
})

test('pindah kategori: seret berkas ke chip kategori lain, atau pilih kategorinya di baris', async () => {
  ;(api.ubahBerkas as Mock).mockResolvedValue(undefined)
  tampil({ jabatan: ['admin'], uid: 'u1' })
  const baris = screen.getByText('SK Penetapan.pdf').closest('li')!
  expect(baris).toHaveAttribute('draggable', 'true')
  fireEvent.dragStart(baris, { dataTransfer: { setData: vi.fn(), effectAllowed: '' } })
  fireEvent.drop(screen.getByRole('button', { name: /^Administrasi/ }), { dataTransfer: { types: [] } })
  await waitFor(() => expect(api.ubahBerkas).toHaveBeenCalledWith('b1', { folder: 'administrasi' }))
  await userEvent.selectOptions(screen.getByLabelText('Kategori SK Penetapan.pdf'), 'laporan')
  await waitFor(() => expect(api.ubahBerkas).toHaveBeenCalledWith('b1', { folder: 'laporan' }))
  // berkas orang lain tidak bisa dipindah
  expect(screen.getByText('Denah.dwg').closest('li')).not.toHaveAttribute('draggable', 'true')
  expect(screen.queryByLabelText('Kategori Denah.dwg')).toBeNull()
})

test('hapus hanya untuk pengunggah atau Team Leader', () => {
  tampil({ jabatan: ['admin'], uid: 'u1' })
  expect(screen.getByRole('button', { name: 'Hapus SK Penetapan.pdf' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Hapus Denah.dwg' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Unduh Denah.dwg' })).toBeInTheDocument()
})

test('foto eksterior: pengawas memilih foto tampak depan dari galeri (foto 0% di atas)', async () => {
  ;(api.pasangFotoEksterior as Mock).mockResolvedValue(undefined)
  tampil({ jabatan: ['pengawas'] })
  const sek = screen.getByRole('region', { name: 'Foto eksterior bangunan' })
  for (const s of ['Tampak depan', 'Tampak belakang', 'Tampak kanan', 'Tampak kiri']) expect(within(sek).getByText(s)).toBeInTheDocument()
  await userEvent.click(within(sek).getByRole('button', { name: 'Pilih foto tampak depan Bangunan 1' }))
  const dlg = screen.getByRole('dialog', { name: 'Pilih foto tampak depan · Bangunan 1' })
  const pilihan = within(dlg).getAllByRole('button', { name: /^Pakai foto/ })
  expect(pilihan[0]).toHaveAccessibleName('Pakai foto Kondisi 0% · Halaman depan')
  await userEvent.click(pilihan[0])
  await waitFor(() => expect(api.pasangFotoEksterior).toHaveBeenCalledWith('p1', 'Bangunan 1', 'depan', 'f1'))
})

test('foto eksterior: bangunan lebih dari satu, tiap bangunan punya tampak sendiri; nama bisa diganti', async () => {
  ;(api.pasangFotoEksterior as Mock).mockResolvedValue(undefined)
  ;(api.ubahNamaBangunan as Mock).mockResolvedValue(undefined)
  tampil({ jabatan: ['pengawas'], eksterior: [{ bangunan: 'Gedung A', sisi: 'depan', foto_id: 'f1' }] })
  const sek = screen.getByRole('region', { name: 'Foto eksterior bangunan' })
  expect(within(sek).getByRole('img', { name: /Gedung A · Tampak depan/ })).toBeInTheDocument()
  await userEvent.click(within(sek).getByRole('button', { name: 'Tambah bangunan' }))
  expect(within(sek).getByLabelText('Nama bangunan 2')).toHaveValue('Bangunan 2')
  await userEvent.click(within(sek).getByRole('button', { name: 'Pilih foto tampak kiri Bangunan 2' }))
  await userEvent.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: /^Pakai foto/ })[1])
  await waitFor(() => expect(api.pasangFotoEksterior).toHaveBeenCalledWith('p1', 'Bangunan 2', 'kiri', 'f2'))
  const nama1 = within(sek).getByLabelText('Nama bangunan 1')
  await userEvent.clear(nama1)
  await userEvent.type(nama1, 'Gedung utama{Enter}')
  await waitFor(() => expect(api.ubahNamaBangunan).toHaveBeenCalledWith('p1', 'Gedung A', 'Gedung utama'))
})

test('foto eksterior: perencana hanya melihat, tanpa tombol pilih', () => {
  tampil({ jabatan: ['perencana'] })
  const sek = screen.getByRole('region', { name: 'Foto eksterior bangunan' })
  expect(within(sek).queryByRole('button', { name: /Pilih foto/ })).toBeNull()
})

test('review: Unduh tidak memakai jendela baru (diblokir Safari iPhone setelah menunggu), tetapi tautan unduhan', async () => {
  ;(api.urlUnduh as Mock).mockResolvedValue('https://contoh.test/signed?download=Denah.dwg')
  const buka = vi.spyOn(window, 'open').mockImplementation(() => null)
  const klik = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
  tampil({ jabatan: ['admin'] })
  await userEvent.click(screen.getByRole('button', { name: 'Unduh Denah.dwg' }))
  await waitFor(() => expect(klik).toHaveBeenCalledTimes(1))
  expect((klik.mock.contexts[0] as HTMLAnchorElement).href).toBe('https://contoh.test/signed?download=Denah.dwg')
  expect(buka).not.toHaveBeenCalled()
  klik.mockRestore(); buka.mockRestore()
})

test('tanggal unggah memakai zona waktu perangkat, bukan UTC (02.30 WIB = 17 Desember)', () => {
  const tz = process.env.TZ
  process.env.TZ = 'Asia/Jakarta'
  try {
    tampil({ jabatan: ['admin'] })
    ;(api.useBerkas as Mock).mockReturnValue({ isLoading: false, data: [{ ...B('b9', 'Malam.pdf', 'lainnya', 'u1'), dibuat_pada: '2026-12-16T19:30:00Z' }] })
    cleanup()
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/proyek/p1/dokumen']}><Routes><Route path="/proyek/:id/dokumen" element={<HalamanDokumenProyek />} /></Routes></MemoryRouter></QueryClientProvider>)
    expect(screen.getByText('Malam.pdf').closest('li')).toHaveTextContent('17 Desember 2026')
  } finally { process.env.TZ = tz }
})

test('hapus banyak: hanya berkas milik sendiri yang dihapus, milik orang lain dilewati', async () => {
  const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValue(true)
  ;(api.hapusBerkasProyek as Mock).mockResolvedValue(undefined)
  tampil({ jabatan: ['admin'] })
  await userEvent.click(screen.getByRole('switch', { name: 'Pilih banyak' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih semua berkas' }))
  await userEvent.click(within(screen.getByRole('toolbar')).getByRole('button', { name: 'Hapus' }))
  expect(konfirmasi.mock.calls[0][0]).toContain('1 berkas lain dilewati')
  await waitFor(() => expect(api.hapusBerkasProyek).toHaveBeenCalledTimes(1))
  expect((api.hapusBerkasProyek as Mock).mock.calls[0][0].id).toBe('b1')
  konfirmasi.mockRestore()
})
