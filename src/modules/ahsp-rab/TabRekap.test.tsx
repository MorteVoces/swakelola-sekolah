import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, type Mock } from 'vitest'
import { TabRekap } from './TabRekap'
import * as api from './api-rab'
import type { DataRab } from './api-rab'
import { hitungRab } from './ahsp-core'
import { keBarisRab } from './rab-data'

vi.mock('./api-rab', () => ({ simpanPpn: vi.fn() }))

function data(ppn: { aktif: boolean; persen: number | string } = { aktif: false, persen: '11.00' }): DataRab {
  return {
    proyek: { id: 'p1', nama_sekolah: 'SDN 1', status_rab: 'draf' },
    pengaturan: { proyek_id: 'p1', daerah: 'Kota Bogor', tahun: 2026, pustaka_id: 'pJabar', ppn_aktif: ppn.aktif, ppn_persen: ppn.persen },
    menu: [{ id: 'm1', proyek_id: 'p1', urutan: 1, kategori: 'rehabilitasi', nama: 'Ruang Kelas', jumlah: 2, satuan: 'Ruang' }],
    item: [{ id: 'i1', proyek_id: 'p1', menu_id: 'm1', urutan: 1, ahsp_id: null, uraian: 'Papan informasi', satuan: 'ls', volume: '2', harga_manual: 1_000_000, kelompok: '', dibuat_oleh: null }],
    komponen: [],
  } as unknown as DataRab
}
const jalankan = async (f: () => Promise<void>) => { await f(); return true }
const tampil = (d: DataRab, bolehUbah = true) => {
  const hasil = hitungRab(keBarisRab(d.item, d.komponen))
  render(<TabRekap data={d} hasil={hasil} bolehUbah={bolehUbah} jalankan={jalankan} />)
}

beforeEach(() => vi.clearAllMocks())

test('rekap per menu: baris A, jumlah, PPN tidak dihitung, total, dibulatkan, terbilang', () => {
  tampil(data())
  const tabel = screen.getByRole('table', { name: 'Rekapitulasi RAB' })
  expect(within(tabel).getByRole('row', { name: /^A Rehabilitasi · Ruang Kelas/ })).toHaveTextContent('2.000.000')
  expect(within(tabel).getByRole('row', { name: /PPN \(tidak dihitung\)/ })).toBeInTheDocument()
  expect(within(tabel).getByRole('row', { name: /Dibulatkan/ })).toHaveTextContent('2.000.000')
  expect(screen.getByText(/Terbilang: Dua Juta Rupiah/)).toBeInTheDocument()
})

test('PPN aktif: tarif tampil dan masuk total', () => {
  tampil(data({ aktif: true, persen: 11 }))
  const tabel = screen.getByRole('table', { name: 'Rekapitulasi RAB' })
  expect(within(tabel).getByRole('row', { name: /PPN 11%/ })).toHaveTextContent('220.000')
  expect(within(tabel).getByRole('row', { name: /^Total/ })).toHaveTextContent('2.220.000')
})

test('PPN selalu dihitung: tidak ada saklar; mengubah tarif menyimpan PPN aktif', async () => {
  ;(api.simpanPpn as Mock).mockResolvedValue(undefined)
  tampil(data({ aktif: true, persen: 11 }))
  expect(screen.queryByRole('switch')).toBeNull()
  const tarif = screen.getByLabelText('Tarif PPN (%)')
  await userEvent.clear(tarif)
  await userEvent.type(tarif, '12{Enter}')
  await waitFor(() => expect(api.simpanPpn).toHaveBeenCalledWith('p1', true, '12'))
})

test('tarif PPN tak terbaca tidak disimpan', async () => {
  tampil(data({ aktif: true, persen: 11 }))
  const tarif = screen.getByLabelText('Tarif PPN (%)')
  await userEvent.clear(tarif)
  await userEvent.type(tarif, '1a{Enter}')
  expect(screen.getByText('Tarif harus angka 0 sampai 100')).toBeInTheDocument()
  expect(api.simpanPpn).not.toHaveBeenCalled()
})

test('RAB disahkan: pengaturan PPN terkunci', () => {
  tampil(data(), false)
  expect(screen.getByLabelText('Tarif PPN (%)')).toBeDisabled()
})
