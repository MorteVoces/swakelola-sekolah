import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import { HalamanBundel, IsiBundel } from './HalamanBundel'

vi.mock('./rute-cetak', async () => {
  const { createElement: h } = await import('react')
  const { useParams } = await import('react-router-dom')
  const { HalamanA4 } = await import('./HalamanA4')
  function Dok({ judul, lanskap }: { judul: string; lanskap?: boolean }) {
    const p = useParams()
    return h(HalamanA4, { namaFile: 'x.pdf', orientasi: lanskap ? 'landscape' : 'portrait', children: h('p', null, `${judul} ${p.id} ${p.tanggal ?? ''}`.trim()) })
  }
  return { RUTE_DOKUMEN: [
    { pola: '/proyek/:id/cetak/rab', el: h(Dok, { judul: 'Dok RAB' }) },
    { pola: '/proyek/:id/cetak/harian/:tanggal', el: h(Dok, { judul: 'Dok harian' }) },
    { pola: '/proyek/:id/cetak/mc0', el: h(Dok, { judul: 'Dok MC', lanskap: true }) },
  ] }
})
vi.mock('../proyek/api', () => ({ useProyek: () => ({ data: { proyek: { nama_sekolah: 'SDN 1' } } }) }))

test('bundel merender beberapa dokumen berurutan dengan parameter masing-masing, satu tombol cetak', () => {
  render(<MemoryRouter initialEntries={['/proyek/p1/cetak/bundel?judul=Harian&d=cetak%2Frab&d=cetak%2Fharian%2F2026-08-03']}>
    <Routes><Route path="/proyek/:id/cetak/bundel" element={<HalamanBundel />} /></Routes></MemoryRouter>)
  expect(screen.getByText('Dok RAB p1')).toBeInTheDocument()
  expect(screen.getByText('Dok harian p1 2026-08-03')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: 'Cetak / simpan PDF' })).toHaveLength(1)
  expect(document.querySelectorAll('.halaman-a4')).toHaveLength(2)
  expect(document.querySelectorAll('.bundel-dok')).toHaveLength(2)
  expect(screen.getByRole('heading', { name: /Bundel Harian/ })).toBeInTheDocument()
})

test('isi bundel kosong memberi petunjuk', () => {
  render(<MemoryRouter><IsiBundel proyekId="p1" path={[]} /></MemoryRouter>)
  expect(screen.getByText(/Centang dokumen/)).toBeInTheDocument()
})

test('dokumen lanskap di dalam bundel tetap lanskap (halaman bernama di CSS cetak)', () => {
  render(<MemoryRouter initialEntries={['/proyek/p1/cetak/bundel?d=cetak%2Frab&d=cetak%2Fmc0']}>
    <Routes><Route path="/proyek/:id/cetak/bundel" element={<HalamanBundel />} /></Routes></MemoryRouter>)
  const [a, b] = document.querySelectorAll('.bundel-dok')
  expect(a).toHaveAttribute('data-orientasi', 'portrait')
  expect(b).toHaveAttribute('data-orientasi', 'landscape')
  expect(a).toHaveAttribute('data-kertas', 'a4p')
  expect(b).toHaveAttribute('data-kertas', 'a4l')
})
