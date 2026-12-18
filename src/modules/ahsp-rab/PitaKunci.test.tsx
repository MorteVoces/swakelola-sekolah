import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PitaKunci } from './PitaKunci'

test('pita kunci RAB tidak menyebut kurva S ikut terkunci (kurva S disusun dan disahkan sendiri)', () => {
  render(<MemoryRouter><PitaKunci jenis="rab" teamLeader={false} keCco="/proyek/p1/cco" /></MemoryRouter>)
  expect(screen.queryByText(/ikut terkunci/)).toBeNull()
  expect(screen.getByText(/Kurva S rencana disusun dan disahkan terpisah/)).toBeInTheDocument()
})
