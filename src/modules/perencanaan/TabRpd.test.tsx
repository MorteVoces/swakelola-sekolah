import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, type Mock } from 'vitest'
import { dataRabContoh } from '../ahsp-rab/rab-uji'
import type { DataRab } from '../ahsp-rab/api-rab'
import * as api from './api-rpd'
import { TabRpd } from './TabRpd'

const isi = vi.hoisted(() => ({ menu: [] as unknown[] }))
vi.mock('./api-rpd', () => ({ useRpd: () => ({ isLoading: false, data: { pengaturan: null, menu: isi.menu } }), simpanRpd: vi.fn() }))

const contoh = () => dataRabContoh() as unknown as DataRab
/** Bangunan tambahan berisi satu item berharga langsung. */
const tambah = (d: DataRab, id: string, kategori: 'management' | 'perabot', nama: string, uraian: string, harga: number, tkdn: number | null = null): DataRab => ({
  ...d,
  menu: [...d.menu, { ...d.menu[0], id, urutan: d.menu.length + 1, kategori, nama, jumlah: 1, satuan: 'Ls' }],
  item: [...d.item, { ...d.item[0], id: `i-${id}`, menu_id: id, ahsp_id: null, uraian, satuan: 'Ls', volume: '1', harga_manual: harga, tkdn_persen: tkdn }],
})
const tampil = (d: DataRab, bolehUbah = true) =>
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TabRpd data={d} bolehUbah={bolehUbah} /></MemoryRouter></QueryClientProvider>)
const baris = (name: string) => within(screen.getByRole('table', { name: 'Rencana penggunaan dana' })).getByRole('row', { name })

beforeEach(() => {
  vi.clearAllMocks()
  isi.menu = [{ menu_id: 'm1', volume: 112, satuan: 'm²', mebelair: 0 }]
  ;(api.simpanRpd as Mock).mockResolvedValue(undefined)
})

test('tanpa bangunan Management: B dari persen, dihitung langsung dan tersimpan otomatis', async () => {
  tampil(contoh())
  expect(baris('Sub total A')).toHaveTextContent('1.573.563')
  const persen = screen.getByLabelText('Biaya perencanaan (%)')
  await userEvent.clear(persen)
  await userEvent.type(persen, '3')
  expect(baris('BIAYA PERENCANAAN (3,00%)')).toHaveTextContent('47.207')
  await waitFor(() => expect(api.simpanRpd).toHaveBeenCalledWith('p1', {
    pengaturan: { persen_perencanaan: 3, persen_pengawasan: 2.75, persen_pengelolaan: 3.1 },
    menu: [{ menu_id: 'm1', volume: 112, satuan: 'm²', mebelair: 0 }],
  }), { timeout: 3000 })
})

test('persen tidak terbaca diberi galat di bawah isian dan tidak disimpan sebagai 0', async () => {
  tampil(contoh())
  const persen = screen.getByLabelText('Biaya pengawasan (%)')
  await userEvent.clear(persen)
  await userEvent.type(persen, 'dua')
  expect(persen).toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByText('Isi angka 0 sampai 100')).toBeInTheDocument()
  await new Promise((r) => setTimeout(r, 1500))
  expect(api.simpanRpd).not.toHaveBeenCalled()
})

test('Management jadi B dan Mebeler jadi C, tidak ikut dihitung di A; isian persen hilang', () => {
  const d = tambah(tambah(contoh(), 'm2', 'management', 'Biaya management', 'Perencanaan teknis', 5_000_000), 'm3', 'perabot', 'Mebeler kelas', 'Kursi siswa', 2_000_000)
  tampil(d)
  expect(baris('Sub total A')).toHaveTextContent('1.573.563')
  expect(baris('Perencanaan teknis')).toHaveTextContent('5.000.000')
  expect(baris('Sub total B')).toHaveTextContent('5.000.000')
  expect(baris('Mebeler kelas')).toHaveTextContent('2.000.000')
  expect(baris('Sub total C')).toHaveTextContent('2.000.000')
  expect(baris('Total')).toHaveTextContent('8.573.563')
  expect(baris('Dibulatkan')).toHaveTextContent('8.573.000')
  expect(screen.queryByLabelText('Biaya perencanaan (%)')).toBeNull()
})

test('TKDN: kolomnya hanya ada saat menyala; yang kosong ditulis Belum diisi', () => {
  const d = tambah(contoh(), 'm2', 'management', 'Biaya management', 'Perencanaan teknis', 5_000_000, 100)
  const { unmount } = tampil(d)
  expect(screen.queryByText('TKDN (%)')).toBeNull()
  unmount()
  tampil({ ...d, pengaturan: { ...d.pengaturan!, tkdn_aktif: true } })
  expect(screen.getByText('TKDN (%)')).toBeInTheDocument()
  expect(baris('Perencanaan teknis')).toHaveTextContent('100,00')
  expect(baris('Ruang Kelas')).toHaveTextContent('Belum diisi')
})

test('RAB terkunci: volume dan satuan hanya dibaca', () => {
  tampil(contoh(), false)
  expect(screen.queryByRole('textbox', { name: 'Volume Ruang Kelas' })).toBeNull()
  expect(baris('Ruang Kelas')).toHaveTextContent('112,00')
  expect(screen.getByLabelText('Biaya perencanaan (%)')).toBeDisabled()
})
