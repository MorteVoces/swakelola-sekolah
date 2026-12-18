import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SekolahSaya } from './SekolahSaya'
import type { Proyek } from '../../lib/db-types'

const P = (id: string, nama: string) => ({ id, nama_sekolah: nama, tanggal_mulai: '2027-01-04', durasi_hari: 120 }) as unknown as Proyek
const R = (tanggalHarian: string[]) => ({ ring: { progresFisik: 30, deviasi: -5, rencanaSekarang: 35 }, tanggalHarian })

test('sekolah yang belum diisi minggu ini di atas, dengan tautan ke minggu berjalan; satu tombol utama', () => {
  render(
    <MemoryRouter>
      <SekolahSaya hariIni="2027-02-15" proyek={[P('a', 'SDN Satu'), P('b', 'SDN Dua'), P('c', 'SDN Tiga')]}
        ringkas={new Map([['a', R(['2027-02-15'])], ['b', R([])], ['c', R([])]])} />
    </MemoryRouter>,
  )
  expect(screen.getByRole('heading', { name: 'Sekolah saya' })).toBeInTheDocument()
  const kartu = screen.getAllByRole('article')
  expect(kartu.map((k) => within(k).getByRole('heading').textContent)).toEqual(['SDN Dua', 'SDN Tiga', 'SDN Satu'])
  expect(within(kartu[0]).getByText('Belum diisi')).toBeInTheDocument()
  expect(within(kartu[2]).getByText('Sudah diisi')).toBeInTheDocument()
  expect(within(kartu[0]).getByText('Minggu ke-7 dari 18')).toBeInTheDocument()
  const isi = within(kartu[0]).getByRole('link', { name: 'Isi minggu ke-7' })
  expect(isi).toHaveAttribute('href', '/proyek/b/harian/minggu/7')
  expect(isi).toHaveClass('btn-primary')
  expect(within(kartu[1]).getByRole('link', { name: 'Isi minggu ke-7' })).not.toHaveClass('btn-primary')
})
