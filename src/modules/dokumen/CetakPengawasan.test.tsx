import type React from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { vi } from 'vitest'
import {
  HalamanCetakBulanan, HalamanCetakHarian, HalamanCetakKurvaS, HalamanCetakMc0, HalamanCetakMingguan, HalamanCetakMingguanFasilitator, HalamanCetakPendahuluan,
} from './CetakPengawasan'
import { daftarBulan } from '../pengawasan/progres-core'

const proyek = {
  id: 'p1', kantor_id: 'k', nama_sekolah: 'SDN 1 Merdeka', npsn: '20311677', jenjang: 'SD', alamat: null, desa: 'Cibuluh', kecamatan: 'Bogor Utara',
  kabupaten: 'Kota Bogor', provinsi: 'Jawa Barat', tahun_anggaran: 2026, nilai_bantuan: 300000000, nomor_sk: 'SK/1', nomor_pks: 'PKS/1',
  tanggal_pks: null, tanggal_mulai: '2026-08-03', durasi_hari: 120, status_rab: 'disahkan', diubah_pada: '',
}
vi.mock('../proyek/api', () => ({ useProyek: () => ({ isLoading: false, data: { proyek, pejabat: [{ proyek_id: 'p1', peran: 'kepala_sekolah', nama: 'Wawan', nip: null }] } }) }))
vi.mock('../ahsp-rab/api-rab', () => ({ useRab: () => ({ isLoading: false, data: {
  proyek: { id: 'p1', nama_sekolah: 'SDN 1 Merdeka', status_rab: 'disahkan' }, pengaturan: null,
  menu: [{ id: 'm1', proyek_id: 'p1', urutan: 1, kategori: 'rehabilitasi', nama: 'Ruang Kelas 1', jumlah: 1, satuan: 'Ruang', dibuat_oleh: null }],
  item: [{ id: 'i1', proyek_id: 'p1', menu_id: 'm1', urutan: 1, ahsp_id: null, uraian: 'Pasangan bata', satuan: 'm2', volume: '100', harga_manual: 150000, dibuat_oleh: null }],
  komponen: [],
} }) }))
vi.mock('../pengawasan/api-pengawasan', async (asli) => ({ ...(await asli<object>()), usePengawasan: () => ({ isLoading: false, data: {
  harian: [{ id: 'h1', proyek_id: 'p1', tanggal: '2026-08-05', cuaca_pagi: 'cerah', cuaca_siang: 'hujan', cuaca_sore: null, cuaca_malam: 'berawan', catatan: 'Pasang bata', kendala: 'Hujan siang',
    jam_kerja_siang: '08.00 s/d 16.00', jam_kerja_malam: '', rencana_besok: 'Plester dinding', dibuat_oleh: null }],
  tenaga: [{ laporan_id: 'h1', jenis: 'pekerja', jumlah: 6 }, { laporan_id: 'h1', jenis: 'pelaksana', jumlah: 1 }], alat: [{ id: 'a1', laporan_id: 'h1', nama: 'Molen', jumlah: 1 }],
  material: [{ id: 'x1', laporan_id: 'h1', nama: 'Semen', satuan: 'zak', volume: '40', keterangan: '' }],
  kegiatan: [{ laporan_id: 'h1', rab_item_id: 'i1', volume: '25' }],
  jadwal: [{ proyek_id: 'p1', rab_item_id: 'i1', minggu_mulai: 1, minggu_selesai: 2 }],
  mc0: { proyek_id: 'p1', tanggal: '2026-08-03', nomor: 'BA/MC0/01', notulen: 'Rapat MC' }, mc0Item: [{ proyek_id: 'p1', rab_item_id: 'i1', volume: '104', keterangan: '' }],
} }) }))
const FOTO = [1, 2, 3, 4, 5, 6, 7].map((arah) => ({ id: `f${arah}`, proyek_id: 'p1', menu_id: 'm1', tahap: 'nol', arah: arah > 6 ? 6 : arah, path: `p1/f${arah}.webp`, path_thumb: `p1/f${arah}-t.webp`, diambil_pada: '2026-08-04T09:00:00Z' }))
  .concat([{ id: 'f9', proyek_id: 'p1', menu_id: 'm1', tahap: 'seratus', arah: 1, path: 'p1/f9.webp', path_thumb: 'p1/f9-t.webp', diambil_pada: '2026-11-30T09:00:00Z' }])
vi.mock('../pengawasan/api-foto', () => ({
  useFoto: () => ({ data: FOTO }),
  useUrlTanda: (ps: string[]) => ({ data: new Map(ps.map((x) => [x, `https://foto.test/${x}`])) }),
}))
const eks = { data: [{ bangunan: 'Bangunan 1', sisi: 'depan', foto_id: 'f1' }] as { bangunan: string; sisi: string; foto_id: string }[] }
vi.mock('../dokumen-proyek/api-berkas', async (asli) => ({ ...(await asli<object>()), useFotoEksterior: () => eks }))
vi.mock('../keuangan/api-keuangan', () => ({ useMaterialMutasi: () => ({ data: [
  { id: 'mm1', proyek_id: 'p1', tanggal: '2026-08-05', nama: 'Bata merah', satuan: 'bh', jenis: 'masuk', volume: 2000, keterangan: '', nomor_bpb: '' },
  { id: 'mm2', proyek_id: 'p1', tanggal: '2026-08-05', nama: 'Sisa kayu', satuan: 'btg', jenis: 'keluar', volume: 3, keterangan: '', nomor_bpb: '' },
] }) }))
vi.mock('../cco/api-cco', () => ({ useCco: () => ({ isLoading: false, data: { cco: [], item: [] } }) }))
vi.mock('../tim/api', () => ({
  usePenugasan: () => ({ data: [{ proyek_id: 'p1', pengguna_id: 'u2', jabatan: 'pengawas' }] }),
  useAnggotaKantor: () => ({ data: [{ id: 'u2', nama: 'Budi Pengawas' }] }),
}))

const AlamatKini = () => <span data-testid="alamat">{useLocation().pathname}</span>
const tampil = (path: string, pola: string, el: React.ReactElement) => render(
  <MemoryRouter initialEntries={[path]}><Routes><Route path={pola} element={el} /></Routes></MemoryRouter>,
)

test('laporan harian memuat tenaga, kegiatan dengan progres, dan nama pengawas', () => {
  tampil('/proyek/p1/cetak/harian/2026-08-05', '/proyek/:id/cetak/harian/:tanggal', <HalamanCetakHarian />)
  expect(screen.getByText('LAPORAN HARIAN')).toBeInTheDocument()
  expect(screen.getByText('25%')).toBeInTheDocument()
  expect(screen.getByText('Budi Pengawas')).toBeInTheDocument()
})

test('laporan harian ala Rumpaka: cuaca 4 waktu, jam kerja, pelaksana, instruksi, hambatan, rencana besok', () => {
  tampil('/proyek/p1/cetak/harian/2026-08-05', '/proyek/:id/cetak/harian/:tanggal', <HalamanCetakHarian />)
  expect(screen.getByText(/Pagi Cerah, siang Hujan, sore —, malam Berawan/)).toBeInTheDocument()
  expect(screen.getByText('08.00 s/d 16.00')).toBeInTheDocument()
  expect(screen.getByRole('cell', { name: 'Pelaksana' })).toBeInTheDocument()
  expect(screen.getByText('Instruksi pengawas: Pasang bata')).toBeInTheDocument()
  expect(screen.getByText('Hari sebagian tidak dapat dipergunakan untuk bekerja: Hujan siang')).toBeInTheDocument()
  expect(screen.getByText('Rencana kerja besok: Plester dinding')).toBeInTheDocument()
})

test('laporan harian: material masuk = material lama + bahan masuk Logistik tanggal itu', () => {
  tampil('/proyek/p1/cetak/harian/2026-08-05', '/proyek/:id/cetak/harian/:tanggal', <HalamanCetakHarian />)
  expect(screen.getByRole('cell', { name: 'Semen' })).toBeInTheDocument()
  expect(screen.getByRole('cell', { name: 'Bata merah' })).toBeInTheDocument()
  expect(screen.queryByRole('cell', { name: 'Sisa kayu' })).toBeNull()
})

test('laporan mingguan menghitung rencana dan realisasi minggu itu', () => {
  tampil('/proyek/p1/cetak/mingguan/1', '/proyek/:id/cetak/mingguan/:minggu', <HalamanCetakMingguan />)
  expect(screen.getByText('LAPORAN MINGGUAN KE-1')).toBeInTheDocument()
  expect(screen.getByText(/Rencana kumulatif 50%, realisasi kumulatif 25%/)).toBeInTheDocument()
  expect(screen.getByText(/Hujan siang/)).toBeInTheDocument()
})

test('BA MC 0% menampilkan selisih volume', () => {
  tampil('/proyek/p1/cetak/mc0', '/proyek/:id/cetak/mc0', <HalamanCetakMc0 />)
  expect(screen.getByText('Nomor: BA/MC0/01')).toBeInTheDocument()
  expect(screen.getByText('4')).toBeInTheDocument()
})

test('bulanan, kurva S, dan pendahuluan tampil tanpa galat', () => {
  tampil('/proyek/p1/cetak/bulanan/2026-08', '/proyek/:id/cetak/bulanan/:bulan', <HalamanCetakBulanan />)
  expect(screen.getByText('LAPORAN BULANAN AGUSTUS 2026')).toBeInTheDocument()
  tampil('/proyek/p1/cetak/kurva-s', '/proyek/:id/cetak/kurva-s', <HalamanCetakKurvaS />)
  expect(screen.getByText('KURVA S RENCANA DAN REALISASI')).toBeInTheDocument()
  tampil('/proyek/p1/cetak/pendahuluan', '/proyek/:id/cetak/pendahuluan', <HalamanCetakPendahuluan />)
  expect(screen.getByText(/selesai 30 November 2026/)).toBeInTheDocument()
})

test('daftar bulan dari mulai sampai selesai, lintas tahun', () => {
  expect(daftarBulan('2026-11-15', '2027-02-10')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
})

test('laporan pendahuluan melampirkan maksimal 6 foto 0% per ruang, urut arah, tanpa foto tahap lain', () => {
  tampil('/proyek/p1/cetak/pendahuluan', '/proyek/:id/cetak/pendahuluan', <HalamanCetakPendahuluan />)
  const foto = screen.getAllByRole('img', { name: /^Ruang Kelas 1 · 0% · arah/ })
  expect(foto).toHaveLength(6)
  expect(foto.map((i) => i.getAttribute('alt'))).toEqual([1, 2, 3, 4, 5, 6].map((a) => `Ruang Kelas 1 · 0% · arah ${a}`))
  expect(screen.queryByRole('img', { name: /100%/ })).toBeNull()
})

test('mingguan format P2SP: baris per menu dengan biaya, bobot, progres volume & bobot tercapai; TTD kepala sekolah, pengawas, pelaksana', () => {
  tampil('/proyek/p1/cetak/mingguan/1', '/proyek/:id/cetak/mingguan/:minggu', <HalamanCetakMingguan />)
  const baris = screen.getByRole('row', { name: /Rehabilitasi · Ruang Kelas 1/ })
  expect(baris).toHaveTextContent('15.000.000,00')
  expect(baris).toHaveTextContent('100%')
  expect(baris).toHaveTextContent('25%')
  expect(screen.getByRole('row', { name: /TOTAL BIAYA/ })).toHaveTextContent('25%')
  expect(screen.getByText('Diperiksa, Tim Teknis (Pengawas),')).toBeInTheDocument()
  expect(screen.getByText('Budi Pengawas')).toBeInTheDocument()
})

test('mingguan versi fasilitator: bobot dan progres per menu, foto per menu, lalu laporan harian minggu itu', () => {
  tampil('/proyek/p1/cetak/mingguan/1/fasilitator', '/proyek/:id/cetak/mingguan/:minggu/fasilitator', <HalamanCetakMingguanFasilitator />)
  expect(screen.getByText(/LAPORAN MINGGUAN FASILITATOR/)).toBeInTheDocument()
  expect(screen.getAllByText('1 (Satu)', { selector: 'td' }).length).toBeGreaterThan(0)
  expect(screen.getByRole('row', { name: /^1 Ruang Kelas 1/ })).toHaveTextContent('25%')
  expect(screen.getByRole('img', { name: 'Ruang 1 · Ruang Kelas 1' })).toBeInTheDocument()
  expect(screen.getByText(/LAPORAN HARIAN/)).toBeInTheDocument()
  expect(screen.getByText('Rabu')).toBeInTheDocument()
  expect(screen.getByText('Pasangan bata: 25 m2')).toBeInTheDocument()
})

test('kurva S templat klasik: jadwal pelaksanaan dengan bobot per minggu, kelompok pekerjaan, rencana kumulatif 100%', () => {
  tampil('/proyek/p1/cetak/kurva-s?templat=klasik', '/proyek/:id/cetak/kurva-s', <HalamanCetakKurvaS />)
  expect(screen.getByText('JADWAL PELAKSANAAN PEKERJAAN (KURVA S)')).toBeInTheDocument()
  const t = screen.getByRole('table', { name: 'Jadwal pelaksanaan' })
  expect(within(t).getByText(/Pekerjaan dinding/)).toBeInTheDocument()
  const kum = within(t).getAllByRole('row').find((r) => r.textContent?.startsWith('Rencana kumulatif'))!
  expect(kum).toHaveTextContent('100')
})

test('ganti templat kurva S tetap di halaman yang sama', async () => {
  // Seperti di halaman Cetak: lembar dirender di dalam halaman lain
  render(<MemoryRouter initialEntries={['/proyek/p1/laporan']}><AlamatKini /><Routes location="/proyek/p1/cetak/kurva-s"><Route path="/proyek/:id/cetak/kurva-s" element={<HalamanCetakKurvaS />} /></Routes></MemoryRouter>)
  expect(screen.getByText('KURVA S RENCANA DAN REALISASI')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Templat klasik' }))
  expect(screen.getByText('JADWAL PELAKSANAAN PEKERJAAN (KURVA S)')).toBeInTheDocument()
  expect(screen.getByTestId('alamat')).toHaveTextContent('/proyek/p1/laporan')
  await userEvent.click(screen.getByRole('button', { name: 'Templat standar' }))
  expect(screen.getByText('KURVA S RENCANA DAN REALISASI')).toBeInTheDocument()
})

test('laporan pendahuluan memuat foto eksterior bangunan: tampak depan, belakang, kanan, kiri', () => {
  tampil('/proyek/p1/cetak/pendahuluan', '/proyek/:id/cetak/pendahuluan', <HalamanCetakPendahuluan />)
  const sek = screen.getByRole('region', { name: 'Foto eksterior bangunan' })
  expect(within(sek).getByRole('img', { name: 'Tampak depan' })).toHaveAttribute('src', 'https://foto.test/p1/f1.webp')
  for (const s of ['Tampak belakang', 'Tampak kanan', 'Tampak kiri']) expect(within(sek).getByText(s)).toBeInTheDocument()
})

test('laporan pendahuluan: sekolah dengan beberapa bangunan dicetak per bangunan berjudul namanya', () => {
  eks.data = [{ bangunan: 'Gedung A', sisi: 'depan', foto_id: 'f1' }, { bangunan: 'Gedung B', sisi: 'kiri', foto_id: 'f1' }]
  try {
    tampil('/proyek/p1/cetak/pendahuluan', '/proyek/:id/cetak/pendahuluan', <HalamanCetakPendahuluan />)
    const sek = screen.getByRole('region', { name: 'Foto eksterior bangunan' })
    expect(within(sek).getByText('Gedung A')).toBeInTheDocument()
    expect(within(sek).getByText('Gedung B')).toBeInTheDocument()
    expect(within(sek).getByRole('img', { name: 'Gedung A · Tampak depan' })).toBeInTheDocument()
    expect(within(sek).getByRole('img', { name: 'Gedung B · Tampak kiri' })).toBeInTheDocument()
  } finally { eks.data = [{ bangunan: 'Bangunan 1', sisi: 'depan', foto_id: 'f1' }] }
})

test('mingguan fasilitator bisa dipecah: ringkasan saja, atau satu laporan harian saja', () => {
  const pola = '/proyek/:id/cetak/mingguan/:minggu/fasilitator'
  const { unmount } = tampil('/proyek/p1/cetak/mingguan/1/fasilitator?bagian=ringkasan', pola, <HalamanCetakMingguanFasilitator />)
  expect(screen.getByText(/LAPORAN MINGGUAN FASILITATOR/)).toBeInTheDocument()
  expect(screen.queryByText(/LAPORAN HARIAN/)).toBeNull()
  unmount()
  tampil('/proyek/p1/cetak/mingguan/1/fasilitator?harian=2026-08-05', pola, <HalamanCetakMingguanFasilitator />)
  expect(screen.queryByText(/LAPORAN MINGGUAN FASILITATOR/)).toBeNull()
  expect(screen.getByText(/LAPORAN HARIAN/)).toBeInTheDocument()
  expect(screen.getByText('Pasangan bata: 25 m2')).toBeInTheDocument()
})
