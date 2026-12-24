import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { GrafikBatang } from './GrafikBatang'

const tampil = (ke?: (i: number) => string) => render(
  <MemoryRouter>
    <GrafikBatang judul="Arus kas per bulan" kategori={['Agu 2026', 'Sep 2026']} format={(n) => `Rp ${n.toLocaleString('id-ID')}`} ke={ke}
      seri={[{ nama: 'Masuk', nilai: [300000, 0], warna: 'utama' }, { nama: 'Keluar', nilai: [120000, 80000], warna: 'kedua' }]} />
  </MemoryRouter>,
)

test('batang per kategori & seri; arahkan atau fokus kolom menampilkan rincian nilainya', async () => {
  tampil()
  const g = screen.getByRole('figure', { name: 'Arus kas per bulan' })
  expect(g.querySelectorAll('rect[data-seri]')).toHaveLength(4)
  const kolom = within(g).getByRole('button', { name: 'Agu 2026: Masuk Rp 300.000, Keluar Rp 120.000' })
  fireEvent.mouseEnter(kolom)
  expect(within(g).getByRole('status')).toHaveTextContent('Agu 2026 · Masuk Rp 300.000 · Keluar Rp 120.000')
  await userEvent.tab()
  expect(within(g).getByRole('status')).toHaveTextContent('Agu 2026')
  await userEvent.keyboard('{ArrowRight}')
  expect(within(g).getByRole('status')).toHaveTextContent('Sep 2026 · Masuk Rp 0 · Keluar Rp 80.000')
})

test('legenda menyembunyikan/menampilkan seri', async () => {
  tampil()
  const g = screen.getByRole('figure', { name: 'Arus kas per bulan' })
  const masuk = within(g).getByRole('button', { name: 'Masuk' })
  expect(masuk).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(masuk)
  expect(masuk).toHaveAttribute('aria-pressed', 'false')
  expect(g.querySelectorAll('rect[data-seri="Masuk"]')).toHaveLength(0)
  expect(g.querySelectorAll('rect[data-seri="Keluar"]')).toHaveLength(2)
})

test('kolom bisa menjadi tautan (mis. buka proyek)', () => {
  tampil((i) => `/proyek/p${i + 1}`)
  const g = screen.getByRole('figure', { name: 'Arus kas per bulan' })
  expect(within(g).getByRole('link', { name: /^Sep 2026:/ })).toHaveAttribute('href', '/proyek/p2')
})

test('skala tetap (mis. persen 0–100) bila maks diberikan', () => {
  render(<MemoryRouter><GrafikBatang judul="Progres" kategori={['A']} maks={100} tinggi={100} format={(n) => `${n}%`} seri={[{ nama: 'Realisasi', nilai: [50], warna: 'utama' }]} /></MemoryRouter>)
  expect(Number(document.querySelector('rect[data-seri]')!.getAttribute('height'))).toBeCloseTo(48, 0)
})

test('label sumbu bisa dipendekkan dan boleh dua baris; nama lengkap tetap di label aksesibel dan rincian', () => {
  render(
    <MemoryRouter>
      <GrafikBatang judul="Realisasi" kategori={['SD Negeri Bantarjati 5', 'SD Negeri Cibuluh 1']} format={(n) => `${n}%`} maks={100}
        labelSumbu={(k) => k.replace('SD Negeri ', '')} seri={[{ nama: 'Realisasi', nilai: [40, 60], warna: 'utama' }]} />
    </MemoryRouter>,
  )
  const g = screen.getByRole('figure', { name: 'Realisasi' })
  const kolom = within(g).getByRole('button', { name: 'SD Negeri Bantarjati 5: Realisasi 40%' })
  const label = within(kolom).getByText('Bantarjati 5')
  expect(label).toHaveAttribute('title', 'SD Negeri Bantarjati 5')
  expect(label.className).toContain('line-clamp-2')
  expect(label.className).not.toContain('truncate')
})
