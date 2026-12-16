import { render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import { dataRabContoh } from '../ahsp-rab/rab-uji'
import { GridFotoMc, susunGridFoto } from './GridFotoMc'

const rab = dataRabContoh({ lumpsum: true })
const f = (id: string, tahap: string, o: { menu?: string | null; item?: string | null; jam?: string } = {}) =>
  ({ id, tahap, menu_id: o.menu ?? 'm1', rab_item_id: o.item ?? null, path_thumb: `p1/${id}-t.webp`, diambil_pada: o.jam ?? '2026-08-01T08:00:00Z', dibuat_pada: '2026-08-01' })
const foto = [
  f('a', 'nol', { item: 'i1' }), f('b', 'dua_lima', { item: 'i1' }), f('c', 'lima_puluh', { item: 'i1' }), f('c2', 'lima_puluh', { item: 'i1', jam: '2026-09-01T08:00:00Z' }),
  f('d', 'nol'), f('e', 'seratus', { item: 'i2' }), f('g', 'progres', { item: 'i1' }),
]
vi.mock('../pengawasan/api-foto', () => ({
  useFoto: () => ({ data: foto }),
  useUrlTanda: (p: string[]) => ({ data: new Map(p.map((x) => [x, `https://x/${x}`])) }),
}))

test('susun grid: per pekerjaan (item RAB, lalu foto umum ruang), satu foto terbaru per tonggak, hanya tahap terpilih', () => {
  const g = susunGridFoto(rab, foto, ['nol', 'dua_lima', 'lima_puluh'])
  expect(g.map((x) => [x.label, x.tahap, x.foto.id])).toEqual([
    ['Pasangan bata', 'nol', 'a'], ['Pasangan bata', 'dua_lima', 'b'], ['Pasangan bata', 'lima_puluh', 'c2'],
    ['Ruang Kelas', 'nol', 'd'],
  ])
})

test('grid foto MC: 3 kolom, keterangan pekerjaan dan persen', () => {
  render(<GridFotoMc proyekId="p1" rab={rab} tahap={['nol', 'dua_lima', 'lima_puluh', 'seratus']} />)
  const grid = screen.getByRole('list', { name: 'Dokumentasi foto' })
  expect(grid).toHaveClass('grid-foto-mc')
  expect(within(grid).getAllByRole('listitem')).toHaveLength(5)
  expect(within(grid).getByText('Pasangan bata · 25%')).toBeInTheDocument()
  expect(within(grid).getByText('Papan informasi · 100%')).toBeInTheDocument()
  expect(within(grid).getByRole('img', { name: 'Pasangan bata · 0%' })).toHaveAttribute('src', 'https://x/p1/a-t.webp')
})
