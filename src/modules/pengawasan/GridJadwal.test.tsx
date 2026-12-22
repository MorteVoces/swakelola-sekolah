import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import type { RabMenu } from '../../lib/db-types'
import { GridJadwal } from './GridJadwal'
import type { ItemProgres } from './ringkas'

const menu = [{ id: 'm1', urutan: 1, nama: 'R Kelas' }] as RabMenu[]
const item = [{ id: 'i1', menu_id: 'm1', uraian: 'Pasang bata', bobot: 100 }] as unknown as ItemProgres[]

test('klik minggu: pola porsi bisa dipilih rata, naik, atau turun', async () => {
  const onUbah = vi.fn()
  render(<GridJadwal item={item} menu={menu} jadwal={[{ rab_item_id: 'i1', minggu: [1, 2, 3, 4], porsi: null }]} nMinggu={6} mode="klik" onUbah={onUbah} />)
  await userEvent.selectOptions(screen.getByLabelText('Pola Pasang bata'), 'naik')
  expect(onUbah).toHaveBeenCalledWith({ rab_item_id: 'i1', minggu: [1, 2, 3, 4], porsi: [10, 20, 30, 40] })
})

test('edit angka: huruf tidak bisa diketik', async () => {
  render(<GridJadwal item={item} menu={menu} jadwal={[{ rab_item_id: 'i1', minggu: [1], porsi: null }]} nMinggu={4} mode="angka" onUbah={vi.fn()} />)
  const sel = screen.getByLabelText('Persen Pasang bata minggu 1')
  await userEvent.clear(sel)
  await userEvent.type(sel, 'sada7,5')
  expect(sel).toHaveValue('7,5')
})

test('grid memenuhi lebar kartu', () => {
  render(<GridJadwal item={item} menu={menu} jadwal={[]} nMinggu={6} mode="klik" onUbah={vi.fn()} />)
  expect(screen.getByRole('table', { name: 'Jadwal kurva S rencana' })).toHaveClass('w-full')
})
