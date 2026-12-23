import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { vi } from 'vitest'
import { PilihSatuan } from './PilihSatuan'
import { DAFTAR_SATUAN } from './satuan-core'

function Uji({ jenis, awal = '', onUbah = vi.fn() }: { jenis: Parameters<typeof PilihSatuan>[0]['jenis']; awal?: string; onUbah?: (v: string) => void }) {
  const [v, setV] = useState(awal)
  return <PilihSatuan jenis={jenis} aria-label="Satuan" value={v} onChange={(x) => { setV(x); onUbah(x) }} />
}

test('daftar satuan disiapkan per jenis: upah, material, alat, pekerjaan, menu', () => {
  expect(DAFTAR_SATUAN.upah).toEqual(expect.arrayContaining(['OH', 'hari', 'jam']))
  expect(DAFTAR_SATUAN.bahan).toEqual(expect.arrayContaining(['kg', 'zak', 'm3', 'bh', 'lbr', 'btg', 'ltr']))
  expect(DAFTAR_SATUAN.alat).toEqual(expect.arrayContaining(['jam', 'hari', 'unit']))
  expect(DAFTAR_SATUAN.pekerjaan).toEqual(expect.arrayContaining(['m1', 'm2', 'm3', 'bh', 'titik', 'ls']))
  expect(DAFTAR_SATUAN.menu).toEqual(expect.arrayContaining(['Ruang', 'Unit', 'Bangunan']))
})

test('pilih dari dropdown; satuan tersimpan tampil terpilih walau beda huruf besar-kecil', async () => {
  const onUbah = vi.fn()
  render(<Uji jenis="bahan" awal="KG" onUbah={onUbah} />)
  expect(screen.getByRole('combobox', { name: 'Satuan' })).toHaveValue('kg')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Satuan' }), 'zak')
  expect(onUbah).toHaveBeenLastCalledWith('zak')
})

test('Lainnya… membuka isian bebas; satuan di luar daftar langsung tampil sebagai isian', async () => {
  const onUbah = vi.fn()
  render(<Uji jenis="upah" onUbah={onUbah} />)
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Satuan' }), 'Lainnya…')
  await userEvent.type(screen.getByRole('textbox', { name: 'Satuan' }), 'minggu')
  expect(onUbah).toHaveBeenLastCalledWith('minggu')
  await userEvent.click(screen.getByRole('button', { name: 'Pilih dari daftar satuan' }))
  expect(screen.getByRole('combobox', { name: 'Satuan' })).toHaveValue('')
})

test('satuan lama di luar daftar tampil di isian bebas', () => {
  render(<Uji jenis="pekerjaan" awal="m' lari" />)
  expect(screen.getByRole('textbox', { name: 'Satuan' })).toHaveValue("m' lari")
})
