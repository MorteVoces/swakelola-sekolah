import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { ToastProvider } from '../../layout/Toast'
import { HalamanKeuangan } from './HalamanKeuangan'
import * as api from './api-keuangan'
import { useJabatan } from '../tim/useJabatan'
import { useSesi } from '../../auth/useSesi'
import { HalamanCetakBuku } from '../dokumen/CetakKeuangan'

const data: api.DataKeuangan = {
  transaksi: [
    { id: 't1', tanggal: '2026-08-01', uraian: 'Dana tahap 1', jenis: 'masuk', kas: 'bank', ke_kas: null, kategori: 'dana_masuk', nominal: 210_000_000, penerima: 'Kemendikdasmen', nomor_bukti: '' },
    { id: 't2', tanggal: '2026-08-03', uraian: 'Semen 40 zak', jenis: 'keluar', kas: 'bank', ke_kas: null, kategori: 'bahan', nominal: 2_600_000, penerima: 'TB Maju', nomor_bukti: 'N-01' },
  ],
  pajak: [{ id: 'pj1', transaksi_id: 't2', jenis: 'pph22', nominal: 39_000, disetor_pada: null }],
  pekerja: [], hariKerja: [], material: [], transport: [], penerima: [], pelaksana: [], aktual: [],
}
vi.mock('./api-keuangan', async (asli) => ({ ...(await asli<typeof api>()), useKeuangan: () => ({ isLoading: false, data }), simpanTransaksi: vi.fn(), hapusTransaksi: vi.fn() }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { pejabat: [], proyek: {
  id: 'p1', nama_sekolah: 'SDN 1', npsn: '20311677', jenjang: 'SD', tahun_anggaran: 2026, nilai_bantuan: 300_000_000, kabupaten: 'Kota Bogor', provinsi: 'Jawa Barat',
  tanggal_mulai: '2026-08-01', durasi_hari: 120,
} } }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: vi.fn() }))
vi.mock('../../auth/useSesi', () => ({ useSesi: vi.fn() }))

function tampil(jabatan: string[], path = '/proyek/p1/keuangan', pola = '/proyek/:id/keuangan', el = <HalamanKeuangan />) {
  ;(useJabatan as Mock).mockReturnValue(jabatan)
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u', team_leader: false } })
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><ToastProvider><Routes><Route path={pola} element={el} /></Routes></ToastProvider></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  // Kas tunai data contoh kosong, jadi pengeluaran tunai selalu ditanyakan dulu
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

test('ringkasan saldo dihitung dari transaksi dan pajak', () => {
  tampil(['admin'])
  expect(screen.getByText('Rp 207.439.000,00')).toBeInTheDocument()
  expect(screen.getByText('Rp 39.000,00')).toBeInTheDocument()
})

test('admin mencatat pengeluaran beserta pajak', async () => {
  ;(api.simpanTransaksi as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Uraian'), 'Besi 10 mm')
  await userEvent.type(screen.getByLabelText('Nominal (Rp)'), '15.000.000')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah pajak dipungut' }))
  await userEvent.type(screen.getByLabelText('Nominal pajak'), '225.000')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
  await waitFor(() => expect(api.simpanTransaksi).toHaveBeenCalled())
  expect((api.simpanTransaksi as Mock).mock.calls[0][0]).toMatchObject({
    jenis: 'keluar', kategori: 'bahan', nominal: 15_000_000, pajak: [{ jenis: 'pph22', nominal: 225_000, disetor_pada: null }],
  })
})

test('pengeluaran menyimpan isian kuitansi BOSP (kode rekening dari daftar, kode kegiatan, wakil toko); uraian rekening tampil', async () => {
  ;(api.simpanTransaksi as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Uraian'), 'Cat tembok')
  await userEvent.type(screen.getByLabelText('Nominal (Rp)'), '643.200')
  await userEvent.type(screen.getByLabelText('Kode rekening (kuitansi)'), '5.1.02.01.01.0001')
  expect(screen.getByText('Belanja Bahan-Bahan Bangunan dan Konstruksi', { selector: 'p' })).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Kode kegiatan'), '05.08.01')
  await userEvent.type(screen.getByLabelText('Nama pemilik/direktur toko'), 'Komang Ruta')
  await userEvent.type(screen.getByLabelText('Jabatan di toko'), 'Direktur')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
  await waitFor(() => expect(api.simpanTransaksi).toHaveBeenCalled())
  expect((api.simpanTransaksi as Mock).mock.calls[0][0]).toMatchObject({
    kode_rekening: '5.1.02.01.01.0001', kode_kegiatan: '05.08.01', penerima_wakil: 'Komang Ruta', penerima_jabatan: 'Direktur',
  })
})

test('Ubah memuat transaksi ke form; simpan memakai id yang sama (bukan transaksi baru)', async () => {
  ;(api.simpanTransaksi as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  const baris = screen.getByText('Semen 40 zak').closest('.list-row') as HTMLElement
  await userEvent.click(within(baris).getByRole('button', { name: 'Ubah' }))
  expect(screen.getByRole('heading', { name: 'Ubah transaksi' })).toBeInTheDocument()
  expect(screen.getByLabelText('Uraian')).toHaveValue('Semen 40 zak')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
  await waitFor(() => expect(api.simpanTransaksi).toHaveBeenCalled())
  expect((api.simpanTransaksi as Mock).mock.calls[0][0]).toMatchObject({ id: 't2', nominal: 2_600_000, uraian: 'Semen 40 zak' })
})

test('Ubah transaksi tidak menghapus tanggal setor pajak yang sudah dicatat', async () => {
  ;(api.simpanTransaksi as Mock).mockResolvedValue(undefined)
  data.pajak[0].disetor_pada = '2026-08-10'
  try {
    tampil(['admin'])
    const baris = screen.getByText('Semen 40 zak').closest('.list-row') as HTMLElement
    await userEvent.click(within(baris).getByRole('button', { name: 'Ubah' }))
    await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
    await waitFor(() => expect(api.simpanTransaksi).toHaveBeenCalled())
    expect((api.simpanTransaksi as Mock).mock.calls[0][0].pajak).toEqual([{ jenis: 'pph22', nominal: 39_000, disetor_pada: '2026-08-10' }])
  } finally {
    data.pajak[0].disetor_pada = null
  }
})

test('Batal mengembalikan form ke catat transaksi baru', async () => {
  tampil(['admin'])
  const baris = screen.getByText('Semen 40 zak').closest('.list-row') as HTMLElement
  await userEvent.click(within(baris).getByRole('button', { name: 'Ubah' }))
  await userEvent.click(screen.getByRole('button', { name: 'Batal' }))
  expect(screen.getByRole('heading', { name: 'Catat transaksi' })).toBeInTheDocument()
  expect(screen.getByLabelText('Uraian')).toHaveValue('')
})

test('pengeluaran baru tanpa nomor bukti diberi nomor BNU lanjutan saat disimpan', async () => {
  ;(api.simpanTransaksi as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Uraian'), 'Pasir')
  await userEvent.type(screen.getByLabelText('Nominal (Rp)'), '500.000')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
  await waitFor(() => expect(api.simpanTransaksi).toHaveBeenCalled())
  expect((api.simpanTransaksi as Mock).mock.calls[0][0].nomor_bukti).toMatch(/^BNU 2\/REVIT\/[IVX]+\/\d{4}$/)
})

test('pengawas hanya melihat, tanpa form dan tanpa tab aktual', () => {
  tampil(['pengawas'])
  expect(screen.queryByRole('button', { name: 'Simpan transaksi' })).not.toBeInTheDocument()
  expect(screen.queryByRole('tab', { name: 'Aktual & plafon' })).not.toBeInTheDocument()
})

test('cetak BKU Agustus: saldo akhir dan terbilang', () => {
  tampil(['admin'], '/proyek/p1/keuangan/cetak/buku/bku/2026-08', '/proyek/:id/keuangan/cetak/buku/:jenis/:bulan', <HalamanCetakBuku />)
  expect(screen.getByText(/BUKU KAS UMUM/)).toBeInTheDocument()
  expect(screen.getAllByText('207.400.000,00').length).toBeGreaterThan(0)
})

test('cetak buku bank format klien: judul BUKU BANK, kolom bernomor, saldo awal, tanpa baris pajak, TTD tiga pihak', () => {
  tampil(['admin'], '/proyek/p1/keuangan/cetak/buku/bank/2026-08', '/proyek/:id/keuangan/cetak/buku/:jenis/:bulan', <HalamanCetakBuku />)
  expect(screen.getByText('BUKU BANK')).toBeInTheDocument()
  expect(screen.getByText('Bulan Agustus 2026')).toBeInTheDocument()
  const tabel = screen.getByText('Saldo awal').closest('table')!
  expect(within(tabel).getByRole('columnheader', { name: 'Debet/ Penerimaan (Rp)' })).toBeInTheDocument()
  expect(within(tabel).getByText('Saldo awal')).toBeInTheDocument()
  expect(within(tabel).queryByText(/PPh 22/)).toBeNull()
  expect(within(tabel).getByText('Semen 40 zak')).toBeInTheDocument()
  expect(screen.getByText('Mengetahui,')).toBeInTheDocument()
  expect(screen.getByText('Kepala SDN 1,')).toBeInTheDocument()
  expect(screen.getByText('Ketua P2SP,')).toBeInTheDocument()
  expect(screen.getByText('Bendahara P2SP,')).toBeInTheDocument()
})

test('I10: simpan gagal tidak mengosongkan form; kirim ulang memakai id yang sama (tidak dobel)', async () => {
  ;(api.simpanTransaksi as Mock).mockRejectedValueOnce(new Error('Sinyal putus')).mockResolvedValue(undefined)
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Uraian'), 'Besi 10 mm')
  await userEvent.type(screen.getByLabelText('Nominal (Rp)'), '15.000.000')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
  expect(await screen.findByText('Sinyal putus')).toBeInTheDocument()
  expect(screen.getByLabelText('Uraian')).toHaveValue('Besi 10 mm')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
  await waitFor(() => expect(api.simpanTransaksi).toHaveBeenCalledTimes(2))
  const [a, b] = (api.simpanTransaksi as Mock).mock.calls.map((c) => c[0].id)
  expect(a).toBeTruthy()
  expect(a).toBe(b)
})

test('panduan: setelah pengeluaran baru tersimpan muncul tautan cetak kuitansinya', async () => {
  ;(api.simpanTransaksi as Mock).mockResolvedValue(undefined)
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Uraian'), 'Semen 40 sak')
  await userEvent.type(screen.getByLabelText('Nominal (Rp)'), '2.600.000')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
  await waitFor(() => expect(api.simpanTransaksi).toHaveBeenCalled())
  const id = (api.simpanTransaksi as Mock).mock.calls[0][0].id
  expect(await screen.findByRole('link', { name: 'Cetak kuitansi' })).toHaveAttribute('href', `/proyek/p1/keuangan/cetak/kuitansi/${id}`)
})

test('hapus banyak transaksi: satu konfirmasi, kegagalan sebagian diberitahukan', async () => {
  const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValue(true)
  ;(api.hapusTransaksi as Mock).mockImplementation(async (id: string) => { if (id === 't1') throw new Error('Tidak berhak') })
  tampil(['admin'])
  await userEvent.click(screen.getByRole('switch', { name: 'Pilih banyak' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih semua transaksi' }))
  await userEvent.click(within(screen.getByRole('toolbar')).getByRole('button', { name: 'Hapus' }))
  expect(konfirmasi).toHaveBeenCalledTimes(1)
  expect(await screen.findByText('1 transaksi dihapus, 1 gagal: Tidak berhak')).toBeInTheDocument()
  expect(api.hapusTransaksi).toHaveBeenCalledTimes(2)
  konfirmasi.mockRestore()
})

test('tanpa hak kelola: klik kanan transaksi hanya cetak dan salin', () => {
  tampil(['pengawas'])
  fireEvent.contextMenu(screen.getByText('Semen 40 zak'))
  expect(screen.getAllByRole('menuitem').map((x) => x.textContent)).toEqual(['Cetak kuitansi', 'Cetak Nota', 'Pilih baris ini', 'Salin baris'])
})

test('pengeluaran melebihi saldo kas ditanyakan dulu; batal = tidak tersimpan', async () => {
  ;(window.confirm as Mock).mockReturnValue(false)
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Uraian'), 'Upah tukang')
  await userEvent.type(screen.getByLabelText('Nominal (Rp)'), '1.000.000')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
  expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('Saldo kas tunai kurang Rp 1.000.000,00'))
  expect(api.simpanTransaksi).not.toHaveBeenCalled()
  // Dari bank saldonya cukup: langsung tersimpan
  ;(window.confirm as Mock).mockClear()
  await userEvent.selectOptions(screen.getByLabelText('Kas'), 'bank')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan transaksi' }))
  await waitFor(() => expect(api.simpanTransaksi).toHaveBeenCalled())
  expect(window.confirm).not.toHaveBeenCalled()
})

test('daftar transaksi bisa dicari dan disaring', async () => {
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Cari'), 'semen')
  expect(screen.getByText('Semen 40 zak')).toBeInTheDocument()
  expect(screen.queryByText('Dana tahap 1')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Hapus saringan' }))
  await userEvent.selectOptions(screen.getByLabelText('Kategori transaksi'), 'dana_masuk')
  expect(screen.queryByText('Semen 40 zak')).toBeNull()
  await userEvent.type(screen.getByLabelText('Cari'), 'xyz')
  expect(screen.getByText('Tidak ada transaksi yang cocok.')).toBeInTheDocument()
})

test('pindah tab dengan isian belum disimpan ditanyakan dulu', async () => {
  ;(window.confirm as Mock).mockReturnValue(false)
  tampil(['admin'])
  await userEvent.type(screen.getByLabelText('Uraian'), 'Besi')
  await userEvent.click(screen.getByRole('tab', { name: 'Transport' }))
  expect(screen.getByLabelText('Uraian')).toHaveValue('Besi')
})
