import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, type Mock } from 'vitest'
import { ImporWorkbook } from './ImporWorkbook'
import * as io from './excel-io'
import * as pustaka from './api-pustaka'
import * as rab from './api-rab'
import { REHAB, SEMUA } from './impor-workbook-uji'
import type { Pustaka } from '../../lib/db-types'

vi.mock('./excel-io', () => ({ bacaWorkbook: vi.fn() }))
vi.mock('./api-pustaka', () => ({ buatPustaka: vi.fn(), imporSumberDaya: vi.fn(), imporAhsp: vi.fn() }))
vi.mock('./api-rab', () => ({ imporRab: vi.fn(), simpanPengaturan: vi.fn() }))

const PUSTAKA: Pustaka[] = [{ id: 'pCustom', kantor_id: 'k1', nama: 'Custom', jenis: 'custom', dibuat_pada: '' }]
function tampil(o: { pustaka?: Pustaka[] } = {}) {
  const onSelesai = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ImporWorkbook proyekId="p1" kantorId="k1" daerah="Kota Bogor" tahun={2026} pustaka={o.pustaka ?? PUSTAKA} onSelesai={onSelesai} />
    </QueryClientProvider>,
  )
  return { onSelesai }
}
const pilihFile = () => userEvent.upload(screen.getByLabelText('Pilih file Excel RAB tim'), new File(['x'], 'RAB - RUANGAN - PAUD KENANGA.xlsx'))

beforeEach(() => {
  vi.clearAllMocks()
  ;(io.bacaWorkbook as Mock).mockResolvedValue(SEMUA)
  ;(pustaka.buatPustaka as Mock).mockResolvedValue({ id: 'pBaru', kantor_id: 'k1', nama: 'Excel KB KENANGA 2026', jenis: 'acuan', dibuat_pada: '' })
  for (const f of [pustaka.imporSumberDaya, pustaka.imporAhsp, rab.imporRab, rab.simpanPengaturan]) (f as Mock).mockResolvedValue(undefined)
})

test('pratinjau: jumlah material/upah/AHSP, sheet RAB dengan centang dari rekap, catatan', async () => {
  tampil()
  await pilihFile()
  const p = await screen.findByRole('region', { name: 'Pratinjau impor Excel tim' })
  expect(within(p).getByText(/3 material dalam 2 kategori, 3 upah, 1 alat/)).toBeInTheDocument()
  expect(within(p).getByText(/2 analisa/)).toBeInTheDocument()
  expect(within(p).getByRole('checkbox', { name: /Ruang Kelas · REHAB KELAS \(1\)/ })).toBeChecked()
  expect(within(p).getByRole('checkbox', { name: /Mebeler Ruang Kelas · MEBELER KELAS/ })).not.toBeChecked()
  expect(within(p).getByLabelText('Nama pustaka acuan baru')).toHaveValue('Excel KB KENANGA 2026')
  expect(within(p).getByText(/catatan/)).toBeInTheDocument()
})

test('impor: pustaka acuan baru, harga ke daerah/tahun RAB, AHSP, pengaturan RAB, lalu RAB dari sheet terpilih', async () => {
  const { onSelesai } = tampil()
  await pilihFile()
  await userEvent.click(await screen.findByRole('button', { name: 'Impor ke RAB' }))
  await waitFor(() => expect(onSelesai).toHaveBeenCalled())
  expect(pustaka.buatPustaka).toHaveBeenCalledWith('k1', 'Excel KB KENANGA 2026')
  const [sd, daerah, tahun, pid] = (pustaka.imporSumberDaya as Mock).mock.calls[0]
  expect([daerah, tahun, pid]).toEqual(['Kota Bogor', 2026, 'pBaru'])
  expect(sd).toEqual(expect.arrayContaining([expect.objectContaining({ kode: 'M.001', nama: 'Pasir Urug', kategori: 'Agregat kasar, bahan perekat & bahan jadinya' })]))
  expect((pustaka.imporAhsp as Mock).mock.calls[0][1]).toBe('pBaru')
  expect((pustaka.imporAhsp as Mock).mock.calls[0][0]).toEqual(expect.arrayContaining([expect.objectContaining({ kode: 'A.2.3.1.10.Hit', overhead_persen: 10 })]))
  expect(rab.simpanPengaturan).toHaveBeenCalledWith('p1', 'Kota Bogor', 2026, 'pBaru')
  const [proyek, data] = (rab.imporRab as Mock).mock.calls[0]
  expect(proyek).toBe('p1')
  expect(data.menu).toEqual([{ kategori: 'rehabilitasi', nama: 'Ruang Kelas', jumlah: 3, satuan: 'Ruang' }])
  expect(data.item).toHaveLength(5)
  // urutan: pustaka → harga → AHSP → pengaturan → RAB
  const urut = [pustaka.imporSumberDaya, pustaka.imporAhsp, rab.simpanPengaturan, rab.imporRab].map((f) => (f as Mock).mock.invocationCallOrder[0])
  expect([...urut].sort((a, b) => a - b)).toEqual(urut)
})

test('pustaka bernama sama sudah ada: dipakai ulang (impor ulang memperbarui, tidak membuat ganda)', async () => {
  tampil({ pustaka: [...PUSTAKA, { id: 'pLama', kantor_id: 'k1', nama: 'Excel KB KENANGA 2026', jenis: 'acuan', dibuat_pada: '' }] })
  await pilihFile()
  await userEvent.click(await screen.findByRole('button', { name: 'Impor ke RAB' }))
  await waitFor(() => expect(rab.imporRab).toHaveBeenCalled())
  expect(pustaka.buatPustaka).not.toHaveBeenCalled()
  expect((pustaka.imporAhsp as Mock).mock.calls[0][1]).toBe('pLama')
})

test('bukan file RAB tim: diberi tahu dan diarahkan ke impor pintar', async () => {
  ;(io.bacaWorkbook as Mock).mockResolvedValue([REHAB])
  tampil()
  await pilihFile()
  expect(await screen.findByRole('alert')).toHaveTextContent('bukan format RAB tim')
})

test('gagal di tengah: pesan menyebut langkahnya', async () => {
  ;(pustaka.imporAhsp as Mock).mockRejectedValue(new Error('Kode sumber daya X tidak ada'))
  tampil()
  await pilihFile()
  await userEvent.click(await screen.findByRole('button', { name: 'Impor ke RAB' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Gagal menyimpan AHSP: Kode sumber daya X tidak ada')
  expect(rab.imporRab).not.toHaveBeenCalled()
})
