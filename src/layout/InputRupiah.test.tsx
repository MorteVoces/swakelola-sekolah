import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InputRupiah, tampilRupiah } from './InputRupiah'

test('tampilan rupiah: angka saja jadi "Rp 1.234.567"; kosong tetap kosong', () => {
  expect(tampilRupiah('1234567')).toBe('Rp 1.234.567')
  expect(tampilRupiah('Rp 1.234.567')).toBe('Rp 1.234.567')
  expect(tampilRupiah('')).toBe('')
  expect(tampilRupiah('0')).toBe('Rp 0')
})

test('di tabel yang kepala kolomnya (Rp): tanpa Rp di isian', () => {
  render(<InputRupiah tanpaRp aria-label="Harga" value="72500" onChange={() => {}} />)
  expect(screen.getByLabelText('Harga')).toHaveValue('72.500,00')
})

test('mengetik langsung tampil sebagai rupiah; nilai yang diterima hanya angka', async () => {
  const dapat: string[] = []
  function Uji() {
    const [v, setV] = useState('')
    return <><label htmlFor="r">Nominal (Rp)</label><InputRupiah id="r" className="input" value={v} onChange={(e) => { dapat.push(e.target.value); setV(e.target.value) }} /></>
  }
  render(<Uji />)
  const el = screen.getByLabelText('Nominal (Rp)')
  expect(el).toHaveAttribute('inputmode', 'numeric')
  await userEvent.type(el, '392.426.700')
  expect(el).toHaveValue('Rp 392.426.700')
  expect(dapat.at(-1)).toBe('392426700')
  await userEvent.tab()
  expect(el).toHaveValue('Rp 392.426.700,00')
  await userEvent.click(el)
  await userEvent.type(el, '5')
  expect(dapat.at(-1)).toBe('3924267005')
  await userEvent.clear(el)
  expect(el).toHaveValue('')
})
