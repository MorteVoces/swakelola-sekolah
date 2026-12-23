import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { ToastProvider } from '../../layout/Toast'
import { HalamanRab } from './HalamanRab'
import * as api from './api-rab'
import { useJabatan } from '../tim/useJabatan'
import { useSesi } from '../../auth/useSesi'

vi.mock('./api-rab', () => ({
  useRab: vi.fn(), simpanPengaturan: vi.fn(), simpanMenu: vi.fn(), hapusMenu: vi.fn(),
  simpanItem: vi.fn(), hapusItem: vi.fn(), pindahUrutan: vi.fn(), sahkanRab: vi.fn(), bukaKembaliRab: vi.fn(), sinkronNilaiKontrak: vi.fn(),
}))
const AHSP_UJI = [
  { id: 'a1', kantor_id: 'k1', pustaka_id: 'pJabar', kode: 'A.1', uraian: 'Pasangan bata', satuan: 'm2', komponen: [] },
  { id: 'a2', kantor_id: 'k1', pustaka_id: 'pDki', kode: 'A.2', uraian: 'Pasangan bata DKI', satuan: 'm2', komponen: [] },
  { id: 'a3', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'C.1', uraian: 'Pasangan bata ekspos', satuan: 'm2', komponen: [] },
]
const pustakaAhsp = vi.hoisted(() => ({ q: { data: null, isLoading: false } as { data: unknown; isLoading: boolean } }))
const pustakaDt = vi.hoisted(() => ({ q: { data: [{ daerah: 'Wonogiri', tahun: 2026 }] } as { data: unknown } }))
vi.mock('./api-pustaka', () => ({
  useAhsp: () => pustakaAhsp.q,
  useDaerahTahun: () => pustakaDt.q,
  usePustaka: () => ({ data: [
    { id: 'pDki', kantor_id: 'k1', nama: 'HSPK DKI', jenis: 'acuan', dibuat_pada: '' },
    { id: 'pJabar', kantor_id: 'k1', nama: 'SE Jawa Barat', jenis: 'acuan', dibuat_pada: '' },
    { id: 'pCustom', kantor_id: 'k1', nama: 'Custom', jenis: 'custom', dibuat_pada: '' },
  ] }),
}))
vi.mock('../tim/useJabatan', () => ({ useJabatan: vi.fn() }))
vi.mock('../pengawasan/api-pengawasan', () => ({ usePengawasan: () => ({ data: { jadwal: [] } }) }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ data: { proyek: { tanggal_mulai: null, durasi_hari: 120 } } }) }))
vi.mock('../../auth/useSesi', () => ({ useSesi: vi.fn() }))
const backup = vi.hoisted(() => ({ data: [] as unknown[] }))
vi.mock('../cco/api-backup', async (asli) => ({ ...(await asli<object>()), useBackup: () => ({ data: backup.data }) }))

const BATA: [string, string, string, number | null][] = [
  ['M.BATA', 'bahan', '70', 750], ['M.SEMEN', 'bahan', '11.5', 1300], ['M.PASIR', 'bahan', '0.043', 270000],
  ['L.PEKERJA', 'upah', '0.3', 105000], ['L.TUKANG', 'upah', '0.1', 120000],
  ['L.KEPALA', 'upah', '0.01', 130000], ['L.MANDOR', 'upah', '0.015', 135000],
]

function dataRab(o: { volume?: string; tanpaHarga?: string; pengaturan?: boolean; status?: 'draf' | 'disahkan'; lumpsum?: boolean } = {}) {
  return {
    proyek: { id: 'p1', nama_sekolah: 'SDN 1 Merdeka', status_rab: o.status ?? 'draf' },
    pengaturan: o.pengaturan === false ? null : { proyek_id: 'p1', daerah: 'Wonogiri', tahun: 2026, pustaka_id: 'pJabar' },
    menu: [{ id: 'm1', proyek_id: 'p1', urutan: 1, kategori: 'rehabilitasi', nama: 'Ruang Kelas', jumlah: 2, satuan: 'Ruang', dibuat_oleh: null }],
    item: [{ id: 'i1', proyek_id: 'p1', menu_id: 'm1', urutan: 1, ahsp_id: 'a1', uraian: 'Pasangan bata', satuan: 'm2', volume: o.volume ?? '12.5', harga_manual: null, kelompok: '', dibuat_oleh: null },
      ...(o.lumpsum ? [{ id: 'i2', proyek_id: 'p1', menu_id: 'm1', urutan: 2, ahsp_id: null, uraian: 'Papan informasi', satuan: 'set', volume: '1', harga_manual: 1_200_000, kelompok: '', dibuat_oleh: null }] : [])],
    komponen: BATA.map(([kode, jenis, koef, harga]) => ({
      proyek_id: 'p1', rab_item_id: 'i1', sumber_daya_id: kode, kode, nama: kode, jenis, satuan: 'u', koefisien: koef,
      harga: kode === o.tanpaHarga ? null : harga, sumber: 'pustaka',
    })),
  }
}

function siapkan(o: Parameters<typeof dataRab>[0] & { jabatan?: string[]; tl?: boolean } = {}) {
  ;(api.useRab as Mock).mockReturnValue({ data: dataRab(o), isLoading: false, refetch: vi.fn() })
  ;(useJabatan as Mock).mockReturnValue(o.jabatan ?? ['perencana'])
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u1', team_leader: o.tl ?? false }, status: 'masuk' })
  ;(api.simpanItem as Mock).mockResolvedValue(undefined)
}

function tampil() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/proyek/p1/rab']}>
        <ToastProvider><Routes><Route path="/proyek/:id/rab" element={<HalamanRab />} /></Routes></ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

async function ubahSel(label: string, teks: string) {
  await userEvent.click(screen.getByRole('button', { name: label }))
  const inp = screen.getByRole('textbox', { name: label })
  await userEvent.clear(inp)
  await userEvent.type(inp, `${teks}{Enter}`)
}

beforeEach(() => {
  vi.clearAllMocks()
  backup.data = []
  pustakaDt.q = { data: [{ daerah: 'Wonogiri', tahun: 2026 }] }
  pustakaAhsp.q = { data: AHSP_UJI, isLoading: false }
})

test('menampilkan menu, baris, harga satuan, jumlah, subtotal menu, dan total', () => {
  siapkan()
  tampil()
  expect(screen.getByText('Rehabilitasi · Ruang Kelas (2 ruang)')).toBeInTheDocument()
  const baris = screen.getByRole('row', { name: /Pasangan bata/ })
  expect(within(baris).getByText('125.885')).toBeInTheDocument()
  expect(within(baris).getByText('1.573.563')).toBeInTheDocument()
  expect(screen.getByTestId('subtotal-m1')).toHaveTextContent('1.573.563')
  expect(screen.getByTestId('total-rab')).toHaveTextContent('Rp 1.573.563')
})

test('mengubah volume menjadi "12,5" mengirim "12.5" dan memperbarui jumlah', async () => {
  siapkan({ volume: '10' })
  tampil()
  await ubahSel('Ubah volume Pasangan bata', '12,5')
  await waitFor(() => expect(api.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'i1', volume: '12.5' })))
})

test('baris dengan harga kurang ditandai dan total diberi peringatan', () => {
  siapkan({ tanpaHarga: 'M.SEMEN' })
  tampil()
  expect(screen.getByText('Harga belum ada: M.SEMEN')).toBeInTheDocument()
  expect(screen.getByText('Belum lengkap')).toBeInTheDocument()
})

test('memilih kode analisa mengisi uraian dan satuan dari AHSP', async () => {
  siapkan()
  tampil()
  await userEvent.type(screen.getByRole('combobox', { name: 'Kode analisa item baru di Ruang Kelas' }), 'bata')
  await userEvent.click(screen.getByRole('option', { name: /\[A\.1\] - Pasangan bata/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Tambah item ke Ruang Kelas' }))
  await waitFor(() =>
    expect(api.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ ahsp_id: 'a1', uraian: 'Pasangan bata', satuan: 'm2', menu_id: 'm1', harga_manual: null })),
  )
})

test('tanpa pengaturan daerah/tahun, editor meminta memilihnya dulu', () => {
  siapkan({ pengaturan: false })
  tampil()
  expect(screen.getByText('Pilih daerah dan tahun harga untuk RAB ini.')).toBeInTheDocument()
  expect(screen.queryByTestId('total-rab')).not.toBeInTheDocument()
})

test('sebelum daerah dipilih, dijelaskan bahwa impor Excel tersedia sesudahnya', () => {
  siapkan({ pengaturan: false })
  tampil()
  expect(screen.getByText(/bisa diisi manual atau diimpor dari Excel/)).toBeInTheDocument()
})

test('daerah harga terisi otomatis begitu daftar daerah selesai dimuat', () => {
  siapkan({ pengaturan: false })
  pustakaDt.q = { data: undefined }
  const { rerender } = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/proyek/p1/rab']}>
        <Routes><Route path="/proyek/:id/rab" element={<HalamanRab />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  expect(screen.getByLabelText('Daerah harga dasar (HSPK)')).toHaveValue('')
  pustakaDt.q = { data: [{ daerah: 'Wonogiri', tahun: 2025 }] }
  rerender(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/proyek/p1/rab']}>
        <Routes><Route path="/proyek/:id/rab" element={<HalamanRab />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  expect(screen.getByLabelText('Daerah harga dasar (HSPK)')).toHaveValue('Wonogiri')
  expect(screen.getByLabelText('Tahun harga')).toHaveValue('2025')
})

test('pustaka tanpa harga dasar: arahkan ke Pustaka AHSP untuk impor sumber daya', () => {
  siapkan({ pengaturan: false })
  pustakaDt.q = { data: [] }
  tampil()
  expect(screen.getByRole('link', { name: 'Pustaka AHSP' })).toHaveAttribute('href', '/pustaka')
})

test('tanpa hak kelola_rab, editor hanya-baca', () => {
  siapkan({ jabatan: ['pengawas'] })
  tampil()
  expect(screen.queryByRole('button', { name: 'Ubah volume Pasangan bata' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Tambah/ })).not.toBeInTheDocument()
  expect(screen.getByTestId('total-rab')).toHaveTextContent('Rp 1.573.563')
})

test('volume tak terbaca ditolak dengan pesan di bawah field', async () => {
  siapkan()
  tampil()
  await ubahSel('Ubah volume Pasangan bata', '12,5,1')
  expect(screen.getByText('Angka tidak terbaca, perubahan dibatalkan')).toBeInTheDocument()
  expect(api.simpanItem).not.toHaveBeenCalled()
})

test('volume ketikan "2.125" (keypad HP bertitik) dibaca 2,125 bukan 2125', async () => {
  siapkan({ volume: '10' })
  tampil()
  await ubahSel('Ubah volume Pasangan bata', '2.125')
  await waitFor(() => expect(api.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'i1', volume: '2.125' })))
})

test('daerah/tahun harga bisa diubah selama draf (mis. membetulkan salah ketik)', async () => {
  siapkan()
  ;(api.simpanPengaturan as Mock).mockResolvedValue(undefined)
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Ubah daerah harga' }))
  const daerah = screen.getByLabelText('Daerah harga dasar (HSPK)')
  expect(daerah).toHaveValue('Wonogiri')
  await userEvent.clear(daerah)
  await userEvent.type(daerah, 'Kab. Wonogiri')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(api.simpanPengaturan).toHaveBeenCalledWith('p1', 'Kab. Wonogiri', 2026, 'pJabar'))
  expect(screen.getByText('Pasangan bata')).toBeInTheDocument()
})

test('daerah harga tidak bisa diubah setelah RAB disahkan', () => {
  siapkan({ status: 'disahkan' })
  tampil()
  expect(screen.queryByRole('button', { name: 'Ubah daerah harga' })).not.toBeInTheDocument()
})

test('volume lebih dari 4 desimal dibulatkan sebelum dikirim', async () => {
  siapkan({ volume: '10' })
  tampil()
  await ubahSel('Ubah volume Pasangan bata', '0,12345')
  await waitFor(() => expect(api.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ volume: '0.1235' })))
})

test('impor RAB menunggu pustaka AHSP termuat supaya kode tidak dianggap tak dikenal', () => {
  siapkan()
  const d = { ...(api.useRab as Mock)().data, menu: [], item: [], komponen: [] }
  ;(api.useRab as Mock).mockReturnValue({ data: d, isLoading: false, refetch: vi.fn() })
  pustakaAhsp.q = { data: undefined, isLoading: true }
  tampil()
  expect(screen.getByText('Memuat pustaka AHSP…')).toBeInTheDocument()
  expect(screen.queryByLabelText('Pilih file Excel RAB')).not.toBeInTheDocument()
  pustakaAhsp.q = { data: AHSP_UJI, isLoading: false }
})

test('pencarian AHSP hanya dari pustaka acuan proyek dan pustaka Custom', async () => {
  siapkan()
  tampil()
  await userEvent.type(screen.getByRole('combobox', { name: 'Kode analisa item baru di Ruang Kelas' }), 'bata')
  expect(screen.getByRole('option', { name: /\[A\.1\] - Pasangan bata/ })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: /\[C\.1\] - Pasangan bata ekspos/ })).toBeInTheDocument()
  expect(screen.queryByRole('option', { name: /\[A\.2\]/ })).not.toBeInTheDocument()
})

test('pengaturan RAB baru memilih pustaka acuan', async () => {
  siapkan({ pengaturan: false })
  ;(api.simpanPengaturan as Mock).mockResolvedValue(undefined)
  tampil()
  await userEvent.selectOptions(screen.getByLabelText('Pustaka AHSP (analisa)'), 'pDki')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(api.simpanPengaturan).toHaveBeenCalledWith('p1', 'Wonogiri', 2026, 'pDki'))
})

test('nama pustaka acuan tampil di kepala RAB', () => {
  siapkan()
  tampil()
  expect(screen.getByText(/Pustaka SE Jawa Barat/)).toBeInTheDocument()
})

test('RAB berjenjang: kelompok pekerjaan bernomor romawi di dalam menu, ditebak dari uraian', () => {
  siapkan({ lumpsum: true })
  tampil()
  expect(screen.getByRole('row', { name: /^I Pekerjaan dinding/ })).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /^II Pekerjaan persiapan/ })).toBeInTheDocument()
})

test('edit di tempat: ganti analisa baris, label pilihan "[Kode] - Nama"', async () => {
  siapkan()
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Ubah Pasangan bata' }))
  await userEvent.click(screen.getByRole('button', { name: 'Ganti analisa Pasangan bata' }))
  await userEvent.type(screen.getByLabelText('Cari AHSP'), 'ekspos')
  await userEvent.click(screen.getByRole('button', { name: /\[C\.1\] - Pasangan bata ekspos/ }))
  await waitFor(() => expect(api.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'i1', ahsp_id: 'a3', uraian: 'Pasangan bata ekspos', satuan: 'm2', harga_manual: null })))
})

test('edit di tempat: harga satuan baris lumpsum', async () => {
  siapkan({ lumpsum: true })
  tampil()
  await ubahSel('Ubah harga satuan Papan informasi', '1.350.000')
  await waitFor(() => expect(api.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'i2', harga_manual: 1_350_000 })))
})

test('atur kelompok: sub-judul baris bisa diubah', async () => {
  siapkan()
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Ubah Pasangan bata' }))
  const k = screen.getByLabelText('Kelompok')
  expect(k).toHaveValue('Pekerjaan dinding')
  await userEvent.clear(k)
  await userEvent.type(k, 'Pekerjaan dinding & plester')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan perubahan' }))
  await waitFor(() => expect(api.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'i1', kelompok: 'Pekerjaan dinding & plester' })))
})

test('RAB kosong: tersedia impor pintar dari file RAB perencana (tanpa template)', () => {
  ;(api.useRab as Mock).mockReturnValue({ data: { ...dataRab(), menu: [], item: [], komponen: [] }, isLoading: false, refetch: vi.fn() })
  ;(useJabatan as Mock).mockReturnValue(['perencana'])
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u1', team_leader: false }, status: 'masuk' })
  tampil()
  expect(screen.getByLabelText('Pilih file Excel RAB perencana (impor pintar)')).toBeInTheDocument()
  expect(screen.getByLabelText('Pilih file Excel RAB')).toBeInTheDocument()
})

test('sumber analisa: pilihan AHSP bertanda Resmi/Custom; baris RAB berlencana sumber dan analisanya bisa dibuka', async () => {
  siapkan()
  tampil()
  const baris = screen.getByRole('row', { name: /Pasangan bata/ })
  expect(within(baris).getByText('AHSP resmi')).toBeInTheDocument()
  await userEvent.click(within(baris).getByRole('button', { name: 'Lihat analisa Pasangan bata' }))
  const an = screen.getByRole('table', { name: 'Analisa Pasangan bata' })
  expect(within(an).getByRole('row', { name: /M\.BATA/ })).toHaveTextContent('52.500')
  expect(within(an).getByText('Harga satuan pekerjaan')).toBeInTheDocument()
  await userEvent.type(screen.getByRole('combobox', { name: 'Kode analisa item baru di Ruang Kelas' }), 'bata')
  expect(screen.getByRole('option', { name: /\[A\.1\].*Resmi/ })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: /\[C\.1\] - Pasangan bata ekspos.*Custom/ })).toBeInTheDocument()
})

test('review: volume item yang punya backup rencana mengikuti backup (tidak bisa diketik), dengan tautan ke backup', () => {
  backup.data = [{ id: 's1', proyek_id: 'p1', rab_item_id: 'i1', jenis: 'rencana', urutan: 1, label: 'Dinding A', qty: 1, p: 5, l: 2.5, t: null, koef: null }]
  siapkan({ volume: '12.5', lumpsum: true })
  tampil()
  expect(screen.queryByRole('button', { name: 'Ubah volume Pasangan bata' })).toBeNull()
  const link = screen.getByRole('link', { name: 'Volume Pasangan bata dari backup volume' })
  expect(link).toHaveAttribute('href', '/proyek/p1/rab/backup')
  expect(link).toHaveTextContent('12,5')
  expect(screen.getByRole('button', { name: 'Ubah volume Papan informasi' })).toBeInTheDocument()
})

test('ubah volume sebaris: toast "tersimpan" dengan Urungkan mengembalikan volume lama', async () => {
  siapkan({ volume: '10' })
  tampil()
  await ubahSel('Ubah volume Pasangan bata', '12,5')
  await waitFor(() => expect(api.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'i1', volume: '12.5' })))
  expect(await screen.findByText('Volume Pasangan bata tersimpan')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Urungkan' }))
  await waitFor(() => expect(api.simpanItem).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'i1', volume: '10' })))
  expect(screen.getByRole('button', { name: 'Ubah volume Pasangan bata' })).toHaveTextContent('10')
})

test('panduan: setelah RAB dikunci muncul tautan ke langkah berikutnya (atur jadwal)', async () => {
  siapkan({ tl: true, jabatan: [] })
  const d = dataRab()
  ;(api.useRab as Mock).mockReturnValue({ data: d, isLoading: false, refetch: vi.fn().mockResolvedValue({ data: d }) })
  ;(api.sahkanRab as Mock).mockResolvedValue(undefined)
  const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValue(true)
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'RAB sudah dicek, kunci RAB' }))
  await waitFor(() => expect(api.sahkanRab).toHaveBeenCalledWith('p1', expect.any(Number)))
  expect(await screen.findByRole('link', { name: 'Buka kurva S' })).toHaveAttribute('href', '/proyek/p1/jadwal')
  konfirmasi.mockRestore()
})

test('satu tabel: menu A dan kelompok I dalam satu daftar; tombol non-RAB tidak ada di halaman RAB', () => {
  siapkan({ lumpsum: true })
  tampil()
  const tabel = screen.getAllByRole('table')
  expect(tabel).toHaveLength(1)
  expect(within(tabel[0]).getByRole('row', { name: /Rehabilitasi · Ruang Kelas/ })).toHaveTextContent(/^A/)
  for (const t of ['Ekspor Excel lengkap', 'Kembali ke proyek', 'Kebutuhan material', 'Cetak RAB', 'Backup volume', 'Atur kelompok pekerjaan']) {
    expect(screen.queryByText(t)).toBeNull()
  }
})

test('RAB disahkan: pita kunci tampil dan angka tidak bisa diklik', () => {
  siapkan({ status: 'disahkan' })
  tampil()
  expect(screen.getByText('RAB terkunci karena sudah dicek pengawas')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Lihat CCO' })).toHaveAttribute('href', '/proyek/p1/cco')
  expect(screen.queryByRole('button', { name: 'Ubah volume Pasangan bata' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Buka kunci' })).toBeNull()
})

test('Team Leader melihat tombol Buka kunci pada RAB yang disahkan', async () => {
  siapkan({ status: 'disahkan', tl: true, jabatan: [] })
  ;(api.bukaKembaliRab as Mock).mockResolvedValue(undefined)
  const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValue(true)
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Buka kunci' }))
  await waitFor(() => expect(api.bukaKembaliRab).toHaveBeenCalledWith('p1'))
  konfirmasi.mockRestore()
})

test('hapus item minta konfirmasi dengan nama item; batal tidak menghapus', async () => {
  siapkan()
  const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValue(false)
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Hapus Pasangan bata' }))
  expect(konfirmasi).toHaveBeenCalledWith('Hapus "Pasangan bata" dari RAB?')
  expect(api.hapusItem).not.toHaveBeenCalled()
  konfirmasi.mockRestore()
})

test('RAB kosong: tabel RAB langsung tampil dengan kolomnya; menu pertama ditambah dari baris di tabel, tanpa kartu Simpan menu', () => {
  ;(api.useRab as Mock).mockReturnValue({ data: { ...dataRab(), menu: [], item: [], komponen: [] }, isLoading: false, refetch: vi.fn() })
  ;(useJabatan as Mock).mockReturnValue(['perencana'])
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u1', team_leader: false }, status: 'masuk' })
  tampil()
  expect(screen.queryByRole('heading', { name: 'Mulai RAB' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Simpan menu' })).toBeNull()
  const tabel = screen.getByRole('table', { name: 'Tabel RAB' })
  for (const k of ['No', 'Kode', 'Uraian pekerjaan', 'Sat', 'Volume', 'Harga satuan', 'Jumlah']) {
    expect(within(tabel).getByRole('columnheader', { name: k })).toBeInTheDocument()
  }
  expect(within(tabel).getByLabelText('Nama menu baru')).toBeInTheDocument()
  // Excel tim (Bahan + Analisa Harga + sheet RAB per ruang) tetap bisa langsung diimpor lengkap
  expect(screen.getByRole('heading', { name: 'Impor RAB lengkap dari Excel tim' })).toBeInTheDocument()
  expect(screen.getByLabelText('Pilih file Excel RAB tim')).toBeInTheDocument()
})

test('RAB kosong tanpa hak ubah: tabel tampil tanpa baris isian', () => {
  ;(api.useRab as Mock).mockReturnValue({ data: { ...dataRab(), menu: [], item: [], komponen: [] }, isLoading: false, refetch: vi.fn() })
  ;(useJabatan as Mock).mockReturnValue(['pengawas'])
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u1', team_leader: false }, status: 'masuk' })
  tampil()
  expect(screen.getByRole('table', { name: 'Tabel RAB' })).toBeInTheDocument()
  expect(screen.getByText('RAB belum diisi perencana.')).toBeInTheDocument()
  expect(screen.queryByLabelText('Nama menu baru')).toBeNull()
})

test('tab Rekap + PPN menampilkan rekapitulasi; tab RAB kembali ke tabel', async () => {
  siapkan()
  tampil()
  expect(screen.getByRole('tab', { name: 'RAB' })).toHaveAttribute('aria-selected', 'true')
  await userEvent.click(screen.getByRole('tab', { name: 'Rekap + PPN' }))
  expect(screen.getByRole('table', { name: 'Rekapitulasi RAB' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Ubah volume Pasangan bata' })).toBeNull()
  await userEvent.click(screen.getByRole('tab', { name: 'RAB' }))
  expect(screen.getByRole('button', { name: 'Ubah volume Pasangan bata' })).toBeInTheDocument()
})

test('menu baru dari baris tabel: ketuk ganda Tambah menu hanya membuat satu menu', async () => {
  ;(api.useRab as Mock).mockReturnValue({ data: { ...dataRab(), menu: [], item: [], komponen: [] }, isLoading: false, refetch: vi.fn() })
  ;(useJabatan as Mock).mockReturnValue(['perencana'])
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u1', team_leader: false }, status: 'masuk' })
  ;(api.simpanMenu as Mock).mockReturnValue(new Promise(() => undefined))
  tampil()
  await userEvent.type(screen.getByLabelText('Nama menu baru'), 'Ruang Kelas 1')
  await userEvent.dblClick(screen.getByRole('button', { name: 'Tambah menu' }))
  expect(api.simpanMenu).toHaveBeenCalledTimes(1)
  expect(api.simpanMenu).toHaveBeenCalledWith(expect.objectContaining({ proyek_id: 'p1', nama: 'Ruang Kelas 1', kategori: 'rehabilitasi', jumlah: 1, satuan: 'Ruang', urutan: 1 }))
  expect(screen.getByRole('button', { name: 'Menyimpan…' })).toBeDisabled()
})

test('menu kedua: tombol + Menu di bawah tabel membuka baris menu baru', async () => {
  siapkan()
  ;(api.simpanMenu as Mock).mockResolvedValue(undefined)
  tampil()
  expect(screen.queryByLabelText('Nama menu baru')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Menu baru' }))
  await userEvent.type(screen.getByLabelText('Nama menu baru'), 'Toilet')
  await userEvent.selectOptions(screen.getByLabelText('Kategori menu baru'), 'bangun_baru')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah menu' }))
  await waitFor(() => expect(api.simpanMenu).toHaveBeenCalledWith(expect.objectContaining({ nama: 'Toilet', kategori: 'bangun_baru', urutan: 2 })))
})

test('kode analisa tampil di kolom sendiri', () => {
  siapkan({ lumpsum: true })
  tampil()
  const bata = screen.getByRole('row', { name: /Pasangan bata/ })
  expect(within(bata).getAllByRole('cell')[1]).toHaveTextContent('A.1')
  const papan = screen.getByRole('row', { name: /Papan informasi/ })
  expect(within(papan).getAllByRole('cell')[1]).toHaveTextContent('—')
})

test('tombol + di tiap tingkat: + Judul di menu, item baru masuk ke judul itu', async () => {
  siapkan()
  tampil()
  await userEvent.click(screen.getByRole('button', { name: 'Tambah judul di Ruang Kelas' }))
  await userEvent.type(screen.getByLabelText('Nama judul baru di Ruang Kelas'), 'Pekerjaan beton{Enter}')
  expect(screen.getByRole('row', { name: 'II Pekerjaan beton' })).toBeInTheDocument()
  expect(screen.getByText('Masuk ke Pekerjaan beton')).toBeInTheDocument()
  await userEvent.type(screen.getByRole('textbox', { name: 'Uraian item baru di Pekerjaan beton' }), 'Bekisting')
  await userEvent.type(screen.getByLabelText('Harga satuan item baru di Pekerjaan beton'), '50000')
  await userEvent.type(screen.getByLabelText('Volume item baru di Pekerjaan beton'), '2{Enter}')
  await waitFor(() => expect(api.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ uraian: 'Bekisting', kelompok: 'Pekerjaan beton', menu_id: 'm1' })))
})

test('tombol + di tiap tingkat: + Sub judul di judul, + Item di judul', async () => {
  siapkan()
  tampil()
  const judul = screen.getByRole('row', { name: /^I / })
  const nama = judul.querySelector('th')!.firstChild!.textContent!
  await userEvent.click(within(judul).getByRole('button', { name: `Tambah sub judul di ${nama}` }))
  await userEvent.type(screen.getByLabelText(`Nama sub judul baru di ${nama}`), 'Dinding kelas{Enter}')
  expect(screen.getByRole('row', { name: 'a Dinding kelas' })).toBeInTheDocument()
  expect(screen.getByText(`Masuk ke ${nama} › Dinding kelas`)).toBeInTheDocument()
  await userEvent.click(within(judul).getByRole('button', { name: `Tambah item di ${nama}` }))
  expect(screen.getByText(`Masuk ke ${nama}`)).toBeInTheDocument()
})

test('nilai kontrak proyek mengikuti total RAB (PPN, dibulatkan) selama RAB terbuka; tidak dikirim bila sudah sama atau RAB terkunci', async () => {
  ;(api.sinkronNilaiKontrak as Mock).mockResolvedValue(undefined)
  siapkan()
  tampil()
  await waitFor(() => expect(api.sinkronNilaiKontrak).toHaveBeenCalledTimes(1), { timeout: 3000 })
  const [proyek, nilai] = (api.sinkronNilaiKontrak as Mock).mock.calls[0]
  expect(proyek).toBe('p1')
  expect(nilai % 1000).toBe(0)
  expect(nilai).toBeGreaterThan(0)
  cleanup()
  ;(api.sinkronNilaiKontrak as Mock).mockClear()
  siapkan({ status: 'disahkan' })
  tampil()
  await new Promise((r) => setTimeout(r, 1200))
  expect(api.sinkronNilaiKontrak).not.toHaveBeenCalled()
})

test('pengaturan harga RAB menjelaskan: daerah = harga dasar (HSPK) upah/bahan/alat, pustaka = AHSP', () => {
  siapkan({ pengaturan: false })
  tampil()
  expect(screen.getByLabelText('Daerah harga dasar (HSPK)')).toBeInTheDocument()
  expect(screen.getByText(/harga dasar upah, bahan, dan alat/)).toBeInTheDocument()
})
