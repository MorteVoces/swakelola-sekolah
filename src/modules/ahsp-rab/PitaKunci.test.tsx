import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PitaKunci } from './PitaKunci'

const pita = (o: Partial<Parameters<typeof PitaKunci>[0]>) =>
  render(<MemoryRouter><PitaKunci jenis="rab" lapanganMulai={false} bolehBuka={false} onBukaKunci={() => undefined} {...o} /></MemoryRouter>)

test('sebelum lapangan mulai: perencana masih bisa membuka, CCO belum ditawarkan', () => {
  pita({ bolehBuka: true, keCco: '/proyek/p1/cco' })
  expect(screen.getByText(/perencana masih bisa membukanya/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Buka kunci' })).toBeInTheDocument()
  expect(screen.queryByRole('link')).toBeNull()
})

test('kurva S setelah lapangan mulai: lewat revisi jadwal atau Team Leader', () => {
  pita({ jenis: 'jadwal', lapanganMulai: true })
  expect(screen.getByText(/revisi yang diajukan pengawas/)).toBeInTheDocument()
  expect(screen.queryByRole('button')).toBeNull()
})
