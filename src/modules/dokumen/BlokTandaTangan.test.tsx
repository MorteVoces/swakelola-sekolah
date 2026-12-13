import { render, screen } from '@testing-library/react'
import { BlokTandaTangan } from './BlokTandaTangan'
import { KopSurat } from './KopSekolah'
import type { Proyek } from '../../lib/db-types'

vi.mock('../proyek/api-berkas', () => ({ useUrlBerkas: (p: string) => ({ data: `https://berkas.test/${p}` }) }))

test('nama dan NIP dari pejabat; peran kosong jadi garis titik-titik', () => {
  render(
    <BlokTandaTangan
      lokasi="Wonogiri"
      tanggal="2026-08-14"
      kolom={[{ judul: 'Kepala Sekolah', peran: 'kepala_sekolah' }, { judul: 'Bendahara', peran: 'bendahara' }]}
      pejabat={[{ id: 'j1', proyek_id: 'p1', peran: 'kepala_sekolah', nama: 'Wawan, S.Pd.', nip: '123456789' }]}
    />,
  )
  expect(screen.getByText('Wonogiri, 14 Agustus 2026')).toBeInTheDocument()
  expect(screen.getByText('Wawan, S.Pd.')).toBeInTheDocument()
  expect(screen.getByText('NIP. 123456789')).toBeInTheDocument()
  expect(screen.getByText('(..............................)')).toBeInTheDocument()
})

test('tanda tangan opsional: tampil sebagai gambar bila pejabat punya ttd_path, kosong bila tidak', () => {
  render(
    <BlokTandaTangan
      kolom={[{ judul: 'Kepala Sekolah', peran: 'kepala_sekolah' }, { judul: 'Bendahara', peran: 'bendahara' }]}
      pejabat={[
        { id: 'j1', proyek_id: 'p1', peran: 'kepala_sekolah', nama: 'Wawan', nip: null, ttd_path: 'p1/ttd-kepala_sekolah-a.png' },
        { id: 'j2', proyek_id: 'p1', peran: 'bendahara', nama: 'Rina', nip: null },
      ]}
    />,
  )
  expect(screen.getByAltText('Tanda tangan Wawan')).toHaveAttribute('src', 'https://berkas.test/p1/ttd-kepala_sekolah-a.png')
  expect(screen.queryByAltText('Tanda tangan Rina')).toBeNull()
})

test('kop surat sekolah: logo, baris instansi, nama sekolah kapital, alamat dan kontak', () => {
  const p = { nama_sekolah: 'SD Negeri Tegallega 2', npsn: '20219102', alamat: 'Jl. Pajajaran', desa: null, kecamatan: 'Bogor Tengah',
    kabupaten: 'Kota Bogor', provinsi: 'Jawa Barat', logo_path: 'p1/logo-a.png', kop_instansi: 'PEMERINTAH KOTA BOGOR\nDINAS PENDIDIKAN',
    telepon: '0251-123', email: 'sd@x.id' } as Proyek
  render(<KopSurat proyek={p} />)
  expect(screen.getByAltText('Logo SD Negeri Tegallega 2')).toBeInTheDocument()
  expect(screen.getByText('PEMERINTAH KOTA BOGOR')).toBeInTheDocument()
  expect(screen.getByText('DINAS PENDIDIKAN')).toBeInTheDocument()
  expect(screen.getByText('SD NEGERI TEGALLEGA 2')).toBeInTheDocument()
  expect(screen.getByText('NPSN 20219102 · Jl. Pajajaran, Bogor Tengah, Kota Bogor, Jawa Barat')).toBeInTheDocument()
  expect(screen.getByText('Telp. 0251-123 · Email: sd@x.id')).toBeInTheDocument()
})
