import { render, screen } from '@testing-library/react'
import { CetakKebutuhanIsi, CetakRabIsi } from './CetakRab'
import { dataRabContoh } from '../ahsp-rab/rab-uji'
import type { DataRab } from '../ahsp-rab/api-rab'
import type { PejabatProyek, Proyek } from '../../lib/db-types'

const proyek: Proyek = {
  id: 'p1', kantor_id: 'k1', nama_sekolah: 'SDN 1 Merdeka', npsn: '20311677', jenjang: 'SD', alamat: null, desa: null,
  kecamatan: null, kabupaten: 'Wonogiri', provinsi: 'Jawa Tengah', tahun_anggaran: 2026, nilai_bantuan: 300000000,
  nomor_sk: null, nomor_pks: null, tanggal_pks: null, tanggal_mulai: null, durasi_hari: 120, status_rab: 'disahkan',
  dibuat_oleh: null, dibuat_pada: '', diubah_pada: '',
}
const pejabat: PejabatProyek[] = [
  { id: 'j1', proyek_id: 'p1', peran: 'kepala_sekolah', nama: 'Wawan, S.Pd.', nip: '123' },
  { id: 'j2', proyek_id: 'p1', peran: 'ketua_p2sp', nama: 'Adi Saputra', nip: null },
]

test('CetakRab memuat kop, menu, baris, total, terbilang, dan tanda tangan', () => {
  render(<CetakRabIsi proyek={proyek} pejabat={pejabat} data={dataRabContoh({ status: 'disahkan' }) as unknown as DataRab} />)
  expect(screen.getByText('RENCANA ANGGARAN BIAYA')).toBeInTheDocument()
  expect(screen.getByText('PROGRAM REVITALISASI SATUAN PENDIDIKAN SEKOLAH DASAR TAHUN 2026')).toBeInTheDocument()
  expect(screen.getAllByText('Rehabilitasi · Ruang Kelas (2 Ruang)')).toHaveLength(2)
  expect(screen.getByText('Pasangan bata')).toBeInTheDocument()
  expect(screen.getByTestId('cetak-total')).toHaveTextContent('1.573.563,00')
  expect(screen.getByText(/Satu Juta Lima Ratus Tujuh Puluh Tiga Ribu Lima Ratus Enam Puluh Tiga Rupiah/)).toBeInTheDocument()
  expect(screen.getByText('Wawan, S.Pd.')).toBeInTheDocument()
  expect(screen.getByText('Adi Saputra')).toBeInTheDocument()
  expect(screen.queryByText('DRAF')).not.toBeInTheDocument()
})

test('CetakRab berstatus draf memuat tanda DRAF', () => {
  render(<CetakRabIsi proyek={{ ...proyek, status_rab: 'draf' }} pejabat={pejabat} data={dataRabContoh() as unknown as DataRab} />)
  expect(screen.getByText('DRAF')).toBeInTheDocument()
})

test('cetak kebutuhan menandai harga yang belum lengkap', () => {
  render(<CetakKebutuhanIsi proyek={proyek} pejabat={pejabat} data={dataRabContoh({ tanpaHarga: 'M.PASIR' }) as unknown as DataRab} />)
  expect(screen.getByText('Catatan: sebagian harga dasar belum ada, biaya belum lengkap.')).toBeInTheDocument()
})

test('CetakRab perencana: rekap per menu, RAB berjenjang, analisa yang terpakai saja, backup volume rencana', () => {
  const data = dataRabContoh({ status: 'disahkan', lumpsum: true }) as unknown as DataRab
  render(<CetakRabIsi proyek={proyek} pejabat={pejabat} data={data} kodeAhsp={new Map([['a1', 'A.4.4.1.10']])}
    backup={[{ id: 's1', rab_item_id: 'i1', jenis: 'rencana', urutan: 1, label: 'Dinding depan', qty: 1, p: 5, l: 2.5, t: null, koef: null }]} />)
  expect(screen.getByText('REKAPITULASI RENCANA ANGGARAN BIAYA')).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /^I Pekerjaan dinding/ })).toBeInTheDocument()
  expect(screen.getByText('ANALISA HARGA SATUAN PEKERJAAN')).toBeInTheDocument()
  expect(screen.getByText(/\[A\.4\.4\.1\.10\] - Pasangan bata \(m²\)/)).toBeInTheDocument()
  expect(screen.queryByText(/Papan informasi \(set\)/)).toBeNull()
  expect(screen.getByRole('row', { name: /M\.BATA/ })).toHaveTextContent('52.500')
  expect(screen.getByRole('row', { name: /^B Material/ })).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /^D Jumlah harga tenaga, material dan peralatan/ })).toHaveTextContent('125.885')
  expect(screen.getByRole('row', { name: /^E Overhead dan keuntungan \(0%\)/ })).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /^F Harga satuan pekerjaan/ })).toHaveTextContent('125.885')
  expect(screen.getByText('PERHITUNGAN VOLUME')).toBeInTheDocument()
  const baris = screen.getByRole('row', { name: /^1 Pasangan bata Dinding depan: 1 × 5 × 2,5/ })
  expect(baris).toHaveTextContent('12,5')
})

test('CetakRab: perhitungan volume berupa rumus dicetak seperti lembar Excel', () => {
  const data = dataRabContoh({ status: 'disahkan', lumpsum: true }) as unknown as DataRab
  render(<CetakRabIsi proyek={proyek} pejabat={pejabat} data={data} kodeAhsp={new Map()}
    backup={[{ id: 's1', rab_item_id: 'i1', jenis: 'rencana', urutan: 1, label: '', qty: 57.3701, p: null, l: null, t: null, koef: null, rumus: '6,97 × 8,12 + 0,232 × 3,335' }]} />)
  expect(screen.getByRole('row', { name: /^1 Pasangan bata 6,97 × 8,12 \+ 0,232 × 3,335/ })).toHaveTextContent('57,37')
})

test('CetakRab: beberapa baris perhitungan dan koefisien besi dicetak per baris dengan hasilnya', () => {
  const data = dataRabContoh({ status: 'disahkan', lumpsum: true }) as unknown as DataRab
  const s = { rab_item_id: 'i1', jenis: 'rencana' as const, label: '', p: null, l: null, t: null }
  render(<CetakRabIsi proyek={proyek} pejabat={pejabat} data={data} kodeAhsp={new Map()}
    backup={[{ ...s, id: 's1', label: 'L1', urutan: 1, qty: 20, koef: null, rumus: '10 × 2' }, { ...s, id: 's2', urutan: 2, qty: 54, koef: 0.617, rumus: '12 × 4,5' }]} />)
  expect(screen.getByText(/^L1: 10 × 2 = 20/)).toBeInTheDocument()
  expect(screen.getByText(/^B2: 12 × 4,5 m × 0,617 kg\/m = 33,3/)).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /^1 Pasangan bata L1: 10/ })).toHaveTextContent('53,3')
})

test('CetakRab berjenjang: judul (I) › sub judul (A) dari tombol + di tabel RAB tercetak bertingkat dengan subtotal', () => {
  const d = dataRabContoh({ status: 'disahkan', lumpsum: true }) as unknown as DataRab
  const data = { ...d, item: d.item.map((i) => ({ ...i, kelompok: i.id === 'i1' ? 'Pekerjaan dinding › Dinding kelas' : 'Pekerjaan dinding › Papan' })) } as DataRab
  render(<CetakRabIsi proyek={proyek} pejabat={pejabat} data={data} />)
  const judul = screen.getByText('Pekerjaan dinding').closest('tr')!
  expect(judul).toHaveTextContent(/^IPekerjaan dinding2\.773\.563,00$/)
  expect(screen.getByText('Dinding kelas').closest('tr')).toHaveTextContent(/^ADinding kelas1\.573\.563,00$/)
  expect(screen.getByText('Papan').closest('tr')).toHaveTextContent(/^BPapan1\.200\.000,00$/)
  expect(screen.queryByText('Pekerjaan dinding › Dinding kelas')).toBeNull()
})

test('CetakRab: kolom TKDN hanya tercetak saat saklar proyek menyala, harga tidak berubah', () => {
  const d = dataRabContoh({ status: 'disahkan', lumpsum: true }) as unknown as DataRab
  const { unmount } = render(<CetakRabIsi proyek={proyek} pejabat={pejabat} data={d} />)
  expect(screen.queryAllByText(/TKDN/)).toHaveLength(0)
  unmount()
  const data = { ...d, pengaturan: { ...d.pengaturan!, tkdn_aktif: true }, komponen: d.komponen.map((k) => ({ ...k, tkdn_persen: 50 })) } as DataRab
  render(<CetakRabIsi proyek={proyek} pejabat={pejabat} data={data} />)
  expect(screen.getAllByText('TKDN (%)').length).toBeGreaterThan(0)
  expect(screen.getByText('Pasangan bata').closest('tr')).toHaveTextContent('50,00')
  expect(screen.getByText('Pasangan bata').closest('tr')).toHaveTextContent('1.573.563,00')
})
