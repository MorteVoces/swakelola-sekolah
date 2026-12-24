import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { HalamanPbj } from './HalamanPbj'
import { HalamanCetakPbj } from '../dokumen/CetakPbj'
import * as api from './api-pbj'
import * as apiKeuangan from '../keuangan/api-keuangan'
import { useSesi } from '../../auth/useSesi'
import type { Pbj } from './pbj-core'

const PAKET: Pbj = {
  id: 'k1', proyek_id: 'p1', kategori: 'Semen', tanggal_perencanaan: '2026-08-04', spesifikasi: 'PCC 50 kg', waktu_serah: '2026-08-06',
  lokasi_serah: 'SDN 1', alokasi: 5_500_000, persyaratan: 'a. Identitas penyedia', penyedia_terpilih: 'A', tanggal_negosiasi: '2026-08-05',
  biaya_kirim: 100_000, nomor_pemesanan: 'SP-01', tanggal_pemesanan: '2026-08-05', tanggal_pemeriksaan: '2026-08-18', pemeriksa: 'Euis',
  tanggal_bast: '2026-08-18', transaksi_id: null,
  penyedia: [{ id: 'A', urutan: 1, nama: 'TB. Agung', alamat: 'Desa Maju', estimasi_kirim: '1 hari' }, { id: 'B', urutan: 2, nama: 'TB. Jaya', alamat: 'Desa Baru', estimasi_kirim: '1 hari' }],
  item: [{ id: 'i1', urutan: 1, nama: 'Semen PCC', satuan: 'zak', jumlah: 100, spesifikasi: '50 kg', sesuai: true, kondisi_baik: true,
    harga: [{ penyedia_id: 'A', harga: 54_000, harga_nego: 53_000 }, { penyedia_id: 'B', harga: 55_000, harga_nego: null }] }],
}
vi.mock('./api-pbj', () => ({ usePbj: vi.fn(), simpanPbj: vi.fn(), hapusPbj: vi.fn() }))
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: {
  proyek: { id: 'p1', nama_sekolah: 'SDN 1 Merdeka', npsn: '1', jenjang: 'SD', tahun_anggaran: 2026, desa: 'Merdeka', kabupaten: 'Wonogiri', alamat: 'Jl. 1' },
  pejabat: [{ id: 'j1', proyek_id: 'p1', peran: 'pelaksana', nama: 'Tarno', nip: null }, { id: 'j2', proyek_id: 'p1', peran: 'kepala_sekolah', nama: 'Wawan', nip: null }],
} }) }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ data: undefined }) }))
vi.mock('../keuangan/api-keuangan', () => ({ simpanTransaksi: vi.fn(), tambahMaterialBanyak: vi.fn(), useKeuangan: () => ({ data: { pajak: [], material: [
  { id: 'm1', nama: 'Pasir', satuan: 'm3', jenis: 'masuk', nomor_bpb: '4', pbj_id: null },
], transaksi: [
  { id: 't0', tanggal: '2026-08-01', uraian: 'Dana', nominal: 50_000_000, jenis: 'masuk', kas: 'bank', ke_kas: null, penerima: '', nomor_bukti: '' },
  { id: 't1', tanggal: '2026-08-19', uraian: 'Bayar semen', nominal: 5_400_000, jenis: 'keluar', kas: 'bank', ke_kas: null, penerima: 'TB. Agung', nomor_bukti: 'BNU 001/VIII/2026' },
] } }) }))
vi.mock('../tim/useJabatan', () => ({ useJabatan: () => ['admin'] }))
vi.mock('../../auth/useSesi', () => ({ useSesi: vi.fn() }))

function tampil(path: string, opsi: { tl?: boolean; data?: Pbj[] } = {}) {
  ;(useSesi as Mock).mockReturnValue({ pengguna: { id: 'u', team_leader: opsi.tl ?? false } })
  ;(api.usePbj as Mock).mockReturnValue({ isLoading: false, data: opsi.data ?? [PAKET] })
  render(
    <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><Routes>
      <Route path="/proyek/:id/pbj" element={<HalamanPbj />} />
      <Route path="/proyek/:id/pbj/:pbjId" element={<HalamanPbj />} />
      <Route path="/proyek/:id/pbj/:pbjId/cetak/:dok" element={<HalamanCetakPbj />} />
    </Routes></MemoryRouter></QueryClientProvider>,
  )
}

beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.restoreAllMocks())

test('daftar paket menampilkan kategori, nilai hasil negosiasi, dan kemajuan langkah', () => {
  tampil('/proyek/p1/pbj')
  const kartu = screen.getByRole('link', { name: /Semen/ })
  expect(kartu).toHaveTextContent('6/7 langkah')
  expect(kartu).toHaveTextContent('Rp 5.400.000,00')
  expect(kartu).toHaveTextContent('Berikutnya: bukti pembayaran')
})

test('Admin menautkan bukti bayar lalu menyimpan paket utuh', async () => {
  ;(api.simpanPbj as Mock).mockResolvedValue(undefined)
  tampil('/proyek/p1/pbj/k1')
  await userEvent.selectOptions(screen.getByLabelText('Transaksi pembayaran (dari buku kas)'), 't1')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan paket' }))
  await waitFor(() => expect(api.simpanPbj).toHaveBeenCalledTimes(1))
  const disimpan = (api.simpanPbj as Mock).mock.calls[0][0] as Pbj
  expect(disimpan.transaksi_id).toBe('t1')
  expect(disimpan.item[0].harga).toHaveLength(2)
  expect(await screen.findByText('Tersimpan.')).toBeInTheDocument()
})

test('paket tidak valid tidak dikirim; galat tampil', async () => {
  tampil('/proyek/p1/pbj/k1')
  await userEvent.clear(screen.getByLabelText('Kategori barang/jasa'))
  await userEvent.click(screen.getByRole('button', { name: 'Simpan paket' }))
  expect(await screen.findByText('Kategori barang/jasa wajib diisi.')).toBeInTheDocument()
  expect(api.simpanPbj).not.toHaveBeenCalled()
})

test('anggota tanpa jabatan admin hanya melihat (tanpa tombol simpan)', async () => {
  const jab = await import('../tim/useJabatan')
  vi.spyOn(jab, 'useJabatan').mockReturnValue(['pengawas'])
  tampil('/proyek/p1/pbj/k1')
  expect(screen.queryByRole('button', { name: 'Simpan paket' })).toBeNull()
  expect(screen.getByLabelText('Kategori barang/jasa')).toBeDisabled()
})

test('cetak negosiasi: harga penawaran vs nego, biaya kirim, total & terbilang, penanda tangan penyedia dan pelaksana', () => {
  tampil('/proyek/p1/pbj/k1/cetak/negosiasi')
  expect(screen.getByText('DOKUMEN NEGOSIASI')).toBeInTheDocument()
  const baris = screen.getByRole('row', { name: /Semen PCC/ })
  expect(within(baris).getByText('54.000,00')).toBeInTheDocument()
  expect(within(baris).getByText('53.000,00')).toBeInTheDocument()
  expect(within(baris).getByText('5.300.000,00')).toBeInTheDocument()
  expect(screen.getByText('Lima Juta Empat Ratus Ribu Rupiah')).toBeInTheDocument()
  expect(screen.getByText('Calon Penyedia,')).toBeInTheDocument()
  expect(screen.getByText('Tarno')).toBeInTheDocument()
})

test('cetak semua: enam dokumen berurutan dalam satu berkas; pemeriksaan memakai kalimat tanggal', () => {
  tampil('/proyek/p1/pbj/k1/cetak/semua')
  for (const j of ['DOKUMEN PERENCANAAN', 'DOKUMEN HASIL PEMBANDINGAN', 'DOKUMEN NEGOSIASI', 'SURAT HASIL PEMERIKSAAN', 'BERITA ACARA SERAH TERIMA BARANG/JASA']) {
    expect(screen.getByText(j)).toBeInTheDocument()
  }
  expect(screen.getByText('Pemesanan Semen')).toBeInTheDocument()
  expect(screen.getAllByText(/Selasa tanggal Delapan Belas bulan Agustus tahun Dua Ribu Dua Puluh Enam/)).toHaveLength(2)
})

test('nominal rupiah diketik angka per angka tetap terbaca (Rp10.000 ke atas tidak terhapus)', async () => {
  tampil('/proyek/p1/pbj/k1')
  const alokasi = screen.getByLabelText('Alokasi anggaran (Rp)')
  await userEvent.clear(alokasi)
  await userEvent.type(alokasi, '6250000')
  expect(alokasi).toHaveValue('Rp 6.250.000')
  const kirim = screen.getByLabelText('Biaya pengiriman (Rp)')
  await userEvent.clear(kirim)
  await userEvent.type(kirim, '125000')
  expect(kirim).toHaveValue('Rp 125.000')
  expect(alokasi).toHaveValue('Rp 6.250.000,00')
})

test('jumlah barang: titik desimal dibaca desimal, titik ribuan tetap ribuan', async () => {
  ;(api.simpanPbj as Mock).mockResolvedValue(undefined)
  tampil('/proyek/p1/pbj/k1')
  const jml = screen.getByLabelText('Jumlah barang 1')
  await userEvent.clear(jml)
  await userEvent.type(jml, '2.5')
  await userEvent.tab()
  await userEvent.click(screen.getByRole('button', { name: 'Simpan paket' }))
  await waitFor(() => expect(api.simpanPbj).toHaveBeenCalledTimes(1))
  expect(((api.simpanPbj as Mock).mock.calls[0][0] as Pbj).item[0].jumlah).toBe(2.5)
})

test('pembayaran dicatat ke Keuangan dari paket PBJ dan langsung ditautkan', async () => {
  tampil('/proyek/p1/pbj/k1')
  await userEvent.click(screen.getByRole('button', { name: 'Catat Rp 5.400.000,00 ke Keuangan' }))
  await screen.findByText('Pembayaran tercatat di Keuangan dan ditautkan ke paket ini.')
  const t = (apiKeuangan.simpanTransaksi as Mock).mock.calls[0][0]
  expect(t).toMatchObject({ proyek_id: 'p1', jenis: 'keluar', kas: 'bank', kategori: 'bahan', nominal: 5_400_000, penerima: 'TB. Agung', uraian: 'Pembelian Semen', tanggal: '2026-08-18' })
  expect(t.nomor_bukti).toMatch(/^BNU /)
  expect((api.simpanPbj as Mock).mock.calls[0][0].transaksi_id).toBe(t.id)
})

test('barang yang sudah diserahterimakan dimasukkan ke Logistik tanpa diketik ulang', async () => {
  tampil('/proyek/p1/pbj/k1')
  await userEvent.click(screen.getByRole('button', { name: 'Masukkan ke Logistik' }))
  await screen.findByText('1 barang masuk ke Logistik.')
  expect(apiKeuangan.tambahMaterialBanyak).toHaveBeenCalledWith([{
    proyek_id: 'p1', pbj_id: 'k1', tanggal: '2026-08-18', nama: 'Semen PCC', satuan: 'zak', jenis: 'masuk', volume: 100, keterangan: 'Dari TB. Agung, PBJ Semen', nomor_bpb: '5',
  }])
})
