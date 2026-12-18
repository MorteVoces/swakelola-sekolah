import { render, screen } from '@testing-library/react'
import { GrupForm } from './GrupForm'

test('grup form: judul berkontras dan keterangan kegunaan', () => {
  render(<GrupForm judul="Tenaga kerja" kegunaan="mencatat jumlah orang yang bekerja hari ini."><input aria-label="Pekerja" /></GrupForm>)
  const g = screen.getByRole('region', { name: 'Tenaga kerja' })
  expect(g).toHaveClass('grup-form')
  expect(screen.getByRole('heading', { name: 'Tenaga kerja' })).toBeInTheDocument()
  expect(screen.getByText('Digunakan untuk: mencatat jumlah orang yang bekerja hari ini.')).toHaveClass('form-ket')
  expect(screen.getByLabelText('Pekerja')).toBeInTheDocument()
})

test('nada peringatan memberi kelas pembeda', () => {
  render(<GrupForm judul="Hapus data" kegunaan="membuang data." nada="peringatan">x</GrupForm>)
  expect(screen.getByRole('region', { name: 'Hapus data' })).toHaveClass('is-peringatan')
})
