import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KurvaS } from './KurvaS'

const tampil = (cetak = false) => render(<KurvaS rencana={[10, 30, 60, 100]} realisasi={[8, 25, 40, 40]} mingguSekarang={3} cetak={cetak} />)

test('interaktif: sorot minggu atau pakai panah untuk melihat rencana, realisasi & deviasi minggu itu', async () => {
  tampil()
  const fig = screen.getByRole('figure', { name: 'Kurva S rencana dan realisasi' })
  fireEvent.mouseEnter(fig.querySelector('rect[data-minggu="2"]')!)
  expect(within(fig).getByRole('status')).toHaveTextContent('Minggu ke-2 · Rencana 30% · Realisasi 25% · Deviasi -5%')
  fireEvent.mouseLeave(fig.querySelector('svg')!)
  await userEvent.tab()
  expect(within(fig).getByRole('status')).toHaveTextContent('Minggu ke-3 · Rencana 60% · Realisasi 40% · Deviasi -20%')
  await userEvent.keyboard('{ArrowRight}')
  expect(within(fig).getByRole('status')).toHaveTextContent('Minggu ke-4 · Rencana 100% · Realisasi belum ada')
})

test('legenda menyembunyikan garis rencana/realisasi', async () => {
  tampil()
  const fig = screen.getByRole('figure', { name: 'Kurva S rencana dan realisasi' })
  await userEvent.click(within(fig).getByRole('button', { name: 'Rencana' }))
  expect(fig.querySelector('path[data-seri="rencana"]')).toBeNull()
  expect(fig.querySelector('path[data-seri="realisasi"]')).not.toBeNull()
})

test('mode cetak tetap statis (tanpa tombol, tanpa fokus)', () => {
  tampil(true)
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.queryByRole('status')).toBeNull()
  expect(document.querySelector('svg')!.getAttribute('tabindex')).toBeNull()
})
