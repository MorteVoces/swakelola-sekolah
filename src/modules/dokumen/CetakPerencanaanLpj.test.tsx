import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, type Mock } from 'vitest'
import { dataRabContoh } from '../ahsp-rab/rab-uji'
import userEvent from '@testing-library/user-event'
import { HalamanCetakBoq, HalamanCetakRks, HalamanCetakRpd, HalamanCetakRpdMingguan } from './CetakPerencanaan'
import * as apiRpd from '../perencanaan/api-rpd'
import { HalamanCetakLpj } from './CetakLpj'

const proyek = {
  id: 'p1', kantor_id: 'k1', nama_sekolah: 'SDN 1 Merdeka', npsn: '20311677', jenjang: 'SD', alamat: 'Jl. 1', desa: null, kecamatan: null,
  kabupaten: 'Wonogiri', provinsi: 'Jawa Tengah', tahun_anggaran: 2026, nilai_bantuan: 300_000_000, nomor_sk: 'SK/1', nomor_pks: 'PKS/1',
  tanggal_pks: null, tanggal_mulai: '2026-08-03', durasi_hari: 14, status_rab: 'disahkan', dibuat_oleh: null, dibuat_pada: '', diubah_pada: '',
}
const rab = dataRabContoh({ status: 'disahkan' })
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { proyek, pejabat: [{ id: 'j', proyek_id: 'p1', peran: 'bendahara', nama: 'Rina', nip: null }] } }) }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ isLoading: false, data: rab }) }))
vi.mock('../pengawasan/api-pengawasan', async (asli) => ({ ...(await asli<object>()), usePengawasan: () => ({ isLoading: false, data: {
  harian: [], tenaga: [], alat: [], material: [], kegiatan: [], mc0: null, mc0Item: [],
  jadwal: rab.item.map((i: { id: string }, n: number) => ({ proyek_id: 'p1', rab_item_id: i.id, minggu_mulai: n === 0 ? 1 : 2, minggu_selesai: 2 })),
} }) }))
vi.mock('../keuangan/api-keuangan', () => ({ useKeuangan: () => ({ isLoading: false, data: {
  transaksi: [
    { id: 'a', tanggal: '2026-08-01', uraian: 'Dana tahap I', jenis: 'masuk', kas: 'bank', ke_kas: null, kategori: 'dana_masuk', nominal: 210_000_000, penerima: '', nomor_bukti: '' },
    { id: 'b', tanggal: '2026-08-05', uraian: 'Semen', jenis: 'keluar', kas: 'bank', ke_kas: null, kategori: 'bahan', nominal: 15_000_000, penerima: 'TB', nomor_bukti: 'KW-1' },
  ],
  pajak: [{ id: 'x', transaksi_id: 'b', jenis: 'pph22', nominal: 225_000, disetor_pada: '2026-08-10' }],
  pekerja: [], hariKerja: [], material: [], transport: [], penerima: [], pelaksana: [], aktual: [],
} }) }))
beforeEach(() => vi.clearAllMocks())
const peran = vi.hoisted(() => ({ jabatan: ['perencana'] as string[] }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: () => peran.jabatan }))
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u', team_leader: false } }) }))
vi.mock('../perencanaan/api-rpd', () => ({
  useRpd: () => ({ isLoading: false, data: { pengaturan: null, menu: [{ menu_id: 'm1', volume: 112, satuan: 'm²', mebelair: 500_000 }] } }),
  simpanRpd: vi.fn(),
}))
vi.mock('../pbj/api-pbj', () => ({ usePbj: () => ({ data: [] }) }))

const tampil = (path: string, pola: string, el: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><Routes><Route path={pola} element={el} /></Routes></MemoryRouter></QueryClientProvider>)

test('BOQ: volume per baris tanpa kolom harga', () => {
  tampil('/proyek/p1/cetak/boq', '/proyek/:id/cetak/boq', <HalamanCetakBoq />)
  expect(screen.getByText('DAFTAR KUANTITAS PEKERJAAN (BILL OF QUANTITY)')).toBeInTheDocument()
  expect(screen.getByText('Pasangan bata')).toBeInTheDocument()
  expect(screen.queryByText(/Harga Satuan/)).toBeNull()
})

test('RPD penggunaan dana format klien: A fisik dari RAB, B administrasi %, C mebelair, total dibulatkan; tanpa istilah Mobiler', () => {
  peran.jabatan = ['admin']
  tampil('/proyek/p1/cetak/rpd', '/proyek/:id/cetak/rpd', <HalamanCetakRpd />)
  expect(screen.getByText('RENCANA PENGGUNAAN DANA')).toBeInTheDocument()
  expect(screen.getByText('PROGRAM REVITALISASI SEKOLAH DASAR')).toBeInTheDocument()
  expect(screen.getByText('A. BIAYA PEMBANGUNAN FISIK')).toBeInTheDocument()
  const kelas = screen.getByRole('row', { name: /^I Ruang Kelas/ })
  expect(kelas).toHaveTextContent('112')
  expect(kelas).toHaveTextContent('1.573.563')
  expect(screen.getByRole('row', { name: /SUB TOTAL A/ })).toHaveTextContent('1.573.563')
  expect(screen.getByRole('row', { name: /BIAYA PERENCANAAN \(2,28%\)/ })).toHaveTextContent('35.877')
  expect(screen.getByText('C. BIAYA MEBELAIR')).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /Mebelair - Ruang Kelas/ })).toHaveTextContent('500.000')
  expect(screen.queryByText(/Mobiler/i)).toBeNull()
  expect(screen.getByRole('row', { name: /TOTAL KESELURUHAN DIBULATKAN/ })).toHaveTextContent(/000,00$/)
  expect(screen.queryByLabelText('Biaya perencanaan (%)')).toBeNull()
})

test('RPD: perencana mengisi persen & mebelair dengan pratinjau langsung lalu menyimpan', async () => {
  peran.jabatan = ['perencana']
  tampil('/proyek/p1/cetak/rpd', '/proyek/:id/cetak/rpd', <HalamanCetakRpd />)
  const persen = screen.getByLabelText('Biaya perencanaan (%)')
  await userEvent.clear(persen)
  await userEvent.type(persen, '3')
  expect(screen.getByRole('row', { name: /BIAYA PERENCANAAN \(3,00%\)/ })).toHaveTextContent('47.207')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan pengaturan RPD' }))
  expect(apiRpd.simpanRpd).toHaveBeenCalledWith('p1', expect.objectContaining({
    pengaturan: { persen_perencanaan: 3, persen_pengawasan: 2.75, persen_pengelolaan: 3.1 },
    menu: [expect.objectContaining({ menu_id: 'm1', volume: 112, satuan: 'm²', mebelair: 500_000 })],
  }))
})

test('RPD: persen tak terbaca diberi galat dan tidak disimpan sebagai 0', async () => {
  peran.jabatan = ['perencana']
  tampil('/proyek/p1/cetak/rpd', '/proyek/:id/cetak/rpd', <HalamanCetakRpd />)
  const persen = screen.getByLabelText('Biaya pengawasan (%)')
  await userEvent.clear(persen)
  await userEvent.type(persen, 'dua')
  expect(persen).toHaveAttribute('aria-invalid', 'true')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan pengaturan RPD' }))
  expect(apiRpd.simpanRpd).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent(/belum benar/)
})

test('RPD per minggu: dana per minggu mengikuti bobot jadwal dan totalnya sama dengan RAB', () => {
  tampil('/proyek/p1/cetak/rpd-mingguan', '/proyek/:id/cetak/rpd-mingguan', <HalamanCetakRpdMingguan />)
  expect(screen.getByText('RENCANA PENARIKAN DANA PER MINGGU')).toBeInTheDocument()
  const jumlah = screen.getAllByRole('row').find((r) => r.textContent?.startsWith('Jumlah'))!
  expect(jumlah).toHaveTextContent('1.573.563,00')
  expect(screen.getByRole('row', { name: /^2 / })).toHaveTextContent('100%')
})

test('RKS: syarat umum menyebut sekolah dan durasi, teknis sesuai pekerjaan RAB', () => {
  tampil('/proyek/p1/cetak/rks', '/proyek/:id/cetak/rks', <HalamanCetakRks />)
  expect(screen.getByText('1. Syarat umum')).toBeInTheDocument()
  expect(screen.getByText(/14 \(empat belas\) hari kalender/)).toBeInTheDocument()
  expect(screen.getByText(/Pekerjaan dinding/)).toBeInTheDocument()
  expect(screen.getByText(/Lingkup pekerjaan \(sesuai RAB\): Pasangan bata\./)).toBeInTheDocument()
})

test('LPJ: penerimaan, penggunaan per komponen, posisi kas, sisa dana, daftar bukti, lampiran BKU', () => {
  tampil('/proyek/p1/keuangan/cetak/lpj', '/proyek/:id/keuangan/cetak/lpj', <HalamanCetakLpj />)
  expect(screen.getByText(/LAPORAN PERTANGGUNGJAWABAN PENGGUNAAN DANA/)).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /Jumlah penerimaan/ })).toHaveTextContent('210.000.000,00')
  expect(screen.getByRole('row', { name: /Sisa dana bantuan/ })).toHaveTextContent('Rp 195.000.000,00')
  const bukti = screen.getAllByRole('row', { name: /KW-1/ }).find((r) => /Kwitansi/.test(r.textContent ?? ''))!
  expect(within(bukti).getByText('Kwitansi')).toBeInTheDocument()
  expect(screen.getByText(/LAMPIRAN · BUKU KAS UMUM/)).toBeInTheDocument()
  expect(screen.getByText('Rina')).toBeInTheDocument()
})

test('RPD: perubahan sah tersimpan otomatis tanpa klik tombol', async () => {
  peran.jabatan = ['perencana']
  ;(apiRpd.simpanRpd as Mock).mockResolvedValue(undefined)
  tampil('/proyek/p1/cetak/rpd', '/proyek/:id/cetak/rpd', <HalamanCetakRpd />)
  const persen = screen.getByLabelText('Biaya pengelolaan (%)')
  await userEvent.clear(persen)
  await userEvent.type(persen, '3')
  await waitFor(() => expect(apiRpd.simpanRpd).toHaveBeenCalledWith('p1', expect.objectContaining({
    pengaturan: { persen_perencanaan: 2.28, persen_pengawasan: 2.75, persen_pengelolaan: 3 },
  })), { timeout: 3000 })
  expect(screen.getByText('Tersimpan otomatis')).toBeInTheDocument()
})
