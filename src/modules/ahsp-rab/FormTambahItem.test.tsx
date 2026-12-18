import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, type Mock } from 'vitest'
import { FormTambahItem } from './FormTambahItem'
import * as rab from './api-rab'
import * as pustaka from './api-pustaka'
import type { AhspLengkap } from './api-pustaka'

vi.mock('./api-rab', () => ({ simpanItem: vi.fn() }))
const AHSP: AhspLengkap[] = [
  { id: 'a1', kantor_id: 'k1', pustaka_id: 'pJabar', kode: 'A.4.1', uraian: 'Pasang rangka atap baja ringan', satuan: 'm2', komponen: [] },
  { id: 'a2', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'KST-0001', uraian: 'Cat lisplang kayu', satuan: 'm1', komponen: [] },
] as unknown as AhspLengkap[]
const SD = [
  { id: 's1', kantor_id: 'k1', pustaka_id: 'pJabar', kode: 'L.01', nama: 'Pekerja', jenis: 'upah', satuan: 'OH' },
  { id: 's2', kantor_id: 'k1', pustaka_id: 'pJabar', kode: 'M.90', nama: 'Papan GRC', jenis: 'bahan', satuan: 'lbr' },
  { id: 's3', kantor_id: 'k1', pustaka_id: 'pDki', kode: 'L.01', nama: 'Pekerja DKI', jenis: 'upah', satuan: 'OH' },
]
vi.mock('./api-pustaka', () => ({
  usePustaka: () => ({ data: [
    { id: 'pJabar', kantor_id: 'k1', nama: 'SE Jawa Barat', jenis: 'acuan', dibuat_pada: '' },
    { id: 'pDki', kantor_id: 'k1', nama: 'HSPK DKI', jenis: 'acuan', dibuat_pada: '' },
    { id: 'pCustom', kantor_id: 'k1', nama: 'Custom', jenis: 'custom', dibuat_pada: '' },
  ] }),
  useSumberDaya: () => ({ data: SD }),
  useHargaDasar: () => ({ data: [{ sumber_daya_id: 's1', daerah: 'Kota Bogor', tahun: 2026, harga: 100_000 }, { sumber_daya_id: 's2', daerah: 'Kota Bogor', tahun: 2026, harga: 95_000 }] }),
  simpanAhspCustom: vi.fn(),
  imporSumberDaya: vi.fn(),
  daftarAhsp: vi.fn(),
  daftarSumberDaya: vi.fn(),
}))

const sumber = (a: AhspLengkap) => (a.pustaka_id === 'pCustom' ? 'custom' : 'resmi') as 'resmi' | 'custom'
function tampil(o: { onSelesai?: () => void; onBatal?: () => void } = {}) {
  const onSelesai = o.onSelesai ?? vi.fn()
  const onBatal = o.onBatal ?? vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FormTambahItem proyekId="p1" menuId="m1" kelompok="Pekerjaan atap" urutan={4} daerah="Kota Bogor" tahun={2026}
        pustakaAcuan="pJabar" ahsp={AHSP} sumber={sumber} onSelesai={onSelesai} onBatal={onBatal} />
    </QueryClientProvider>,
  )
  return { onSelesai, onBatal }
}

beforeEach(() => {
  vi.clearAllMocks()
  ;(rab.simpanItem as Mock).mockResolvedValue(undefined)
  ;(pustaka.daftarSumberDaya as Mock).mockResolvedValue(SD)
})

test('analisa tidak ditemukan: tawarkan Tambah analisa baru', async () => {
  tampil()
  await userEvent.type(screen.getByLabelText('Cari AHSP'), 'lisplang GRC')
  expect(screen.getByText('Belum ada analisa "lisplang GRC" di AHSP resmi maupun custom.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tambah analisa baru' })).toBeInTheDocument()
})

test('pilih AHSP lalu Tambah ke RAB: kelompok dari baris, volume kosong = 0', async () => {
  const { onSelesai } = tampil()
  const tambah = screen.getByRole('button', { name: 'Tambah ke RAB' })
  expect(tambah).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Cari AHSP'), 'rangka')
  await userEvent.click(screen.getByRole('button', { name: /\[A\.4\.1\] - Pasang rangka atap baja ringan/ }))
  expect(screen.getByLabelText('Uraian pekerjaan')).toHaveValue('Pasang rangka atap baja ringan')
  expect(screen.getByLabelText('Kelompok')).toHaveValue('Pekerjaan atap')
  await userEvent.click(tambah)
  await waitFor(() => expect(rab.simpanItem).toHaveBeenCalledWith({
    proyek_id: 'p1', menu_id: 'm1', urutan: 4, ahsp_id: 'a1', uraian: 'Pasang rangka atap baja ringan', satuan: 'm2',
    volume: '0', harga_manual: null, kelompok: 'Pekerjaan atap',
  }))
  expect(onSelesai).toHaveBeenCalled()
})

test('uraian yang sudah diketik tidak ditimpa saat memilih analisa; volume ketikan dibaca', async () => {
  tampil()
  await userEvent.type(screen.getByLabelText('Uraian pekerjaan'), 'Rangka atap teras')
  await userEvent.type(screen.getByLabelText('Cari AHSP'), 'rangka')
  await userEvent.click(screen.getByRole('button', { name: /\[A\.4\.1\]/ }))
  await userEvent.type(screen.getByLabelText('Volume'), '24,5')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah ke RAB' }))
  await waitFor(() => expect(rab.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ uraian: 'Rangka atap teras', volume: '24.5' })))
})

test('lumpsum: harga satuan diketik langsung, satuan default ls', async () => {
  tampil()
  await userEvent.type(screen.getByLabelText('Uraian pekerjaan'), 'Papan nama proyek')
  await userEvent.click(screen.getByRole('radio', { name: 'Lumpsum' }))
  expect(screen.getByLabelText('Satuan')).toHaveValue('ls')
  await userEvent.type(screen.getByLabelText('Harga satuan'), '750.000')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah ke RAB' }))
  await waitFor(() => expect(rab.simpanItem).toHaveBeenCalledWith(expect.objectContaining({
    ahsp_id: null, uraian: 'Papan nama proyek', satuan: 'ls', harga_manual: 750000, volume: '0',
  })))
})

test('Batal dengan isian terisi minta konfirmasi; ditolak = isian tetap', async () => {
  const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const { onBatal } = tampil()
  await userEvent.type(screen.getByLabelText('Uraian pekerjaan'), 'Talang')
  await userEvent.click(screen.getByRole('button', { name: 'Batal' }))
  expect(konfirmasi).toHaveBeenCalledWith('Buang isian item ini?')
  expect(onBatal).not.toHaveBeenCalled()
  expect(screen.getByLabelText('Uraian pekerjaan')).toHaveValue('Talang')
  konfirmasi.mockRestore()
})

test('analisa baru di tempat: simpan ke AHSP custom lalu langsung terpilih untuk item', async () => {
  const baru = { id: 'a9', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'KST-0002', uraian: 'Lisplang GRC', satuan: 'm1', komponen: [] }
  ;(pustaka.simpanAhspCustom as Mock).mockResolvedValue(undefined)
  ;(pustaka.daftarAhsp as Mock).mockResolvedValueOnce(AHSP).mockResolvedValue([...AHSP, baru])
  tampil()
  await userEvent.type(screen.getByLabelText('Uraian pekerjaan'), 'Lisplang GRC')
  await userEvent.type(screen.getByLabelText('Cari AHSP'), 'lisplang GRC')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah analisa baru' }))
  const d = screen.getByRole('dialog', { name: 'Analisa baru' })
  expect(within(d).getByLabelText('Kode')).toHaveValue('KST-0002')
  expect(within(d).getByLabelText('Uraian analisa')).toHaveValue('Lisplang GRC')
  await userEvent.type(within(d).getByLabelText('Satuan analisa'), 'm1')
  await userEvent.type(within(d).getByLabelText('Cari tenaga kerja'), 'pekerja')
  expect(within(d).queryByRole('button', { name: /Pekerja DKI/ })).toBeNull()
  await userEvent.click(within(d).getByRole('button', { name: /L\.01 · Pekerja/ }))
  await userEvent.type(within(d).getByLabelText('Koefisien Pekerja'), '0,1')
  expect(within(d).getByTestId('analisa-D')).toHaveTextContent('10.000')
  await userEvent.click(within(d).getByRole('button', { name: 'Simpan & pakai di RAB' }))
  await waitFor(() => expect(pustaka.simpanAhspCustom).toHaveBeenCalledWith(
    { kode: 'KST-0002', uraian: 'Lisplang GRC', satuan: 'm1', komponen: [{ sumber_daya_id: 's1', koefisien: '0.1' }] }, 'pCustom'))
  expect(pustaka.imporSumberDaya).not.toHaveBeenCalled()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByText(/\[KST-0002\] - Lisplang GRC/)).toBeInTheDocument()
})

test('analisa baru dengan bahan yang belum ada: bahan disimpan dulu dengan kode SDK', async () => {
  const baru = { id: 'a9', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'KST-0002', uraian: 'Lisplang GRC', satuan: 'm1', komponen: [] }
  ;(pustaka.imporSumberDaya as Mock).mockResolvedValue(undefined)
  ;(pustaka.simpanAhspCustom as Mock).mockResolvedValue(undefined)
  ;(pustaka.daftarAhsp as Mock).mockResolvedValueOnce(AHSP).mockResolvedValue([...AHSP, baru])
  tampil()
  await userEvent.type(screen.getByLabelText('Cari AHSP'), 'Lisplang GRC')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah analisa baru' }))
  const d = screen.getByRole('dialog', { name: 'Analisa baru' })
  await userEvent.type(within(d).getByLabelText('Satuan analisa'), 'm1')
  await userEvent.click(within(d).getByRole('button', { name: 'Bahan baru' }))
  await userEvent.type(within(d).getByLabelText('Nama bahan baru'), 'Sekrup GRC')
  await userEvent.type(within(d).getByLabelText('Satuan bahan baru'), 'bh')
  await userEvent.type(within(d).getByLabelText('Harga dasar bahan baru'), '300')
  await userEvent.type(within(d).getByLabelText('Koefisien Sekrup GRC'), '8')
  await userEvent.click(within(d).getByRole('button', { name: 'Simpan & pakai di RAB' }))
  await waitFor(() => expect(pustaka.imporSumberDaya).toHaveBeenCalledWith(
    [{ kode: 'SDK-0001', nama: 'Sekrup GRC', jenis: 'bahan', satuan: 'bh', harga: 300n }], 'Kota Bogor', 2026, 'pCustom'))
  expect(pustaka.simpanAhspCustom).toHaveBeenCalledWith(
    { kode: 'KST-0002', uraian: 'Lisplang GRC', satuan: 'm1', komponen: [{ kode_sumber_daya: 'SDK-0001', koefisien: '8' }] }, 'pCustom')
})

test('kode usulan yang ternyata sudah dipakai orang lain (daftar di HP basi) dinaikkan, analisa lain tidak tertimpa', async () => {
  const milikLain = { id: 'a8', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'KST-0002', uraian: 'Talang PVC', satuan: 'm1', komponen: [] }
  const baru = { id: 'a9', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'KST-0003', uraian: 'Lisplang GRC', satuan: 'm1', komponen: [] }
  ;(pustaka.simpanAhspCustom as Mock).mockResolvedValue(undefined)
  ;(pustaka.imporSumberDaya as Mock).mockResolvedValue(undefined)
  ;(pustaka.daftarAhsp as Mock).mockResolvedValueOnce([...AHSP, milikLain]).mockResolvedValue([...AHSP, milikLain, baru])
  ;(pustaka.daftarSumberDaya as Mock).mockResolvedValue([...SD, { id: 's9', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'SDK-0001', nama: 'Lem', jenis: 'bahan', satuan: 'kg' }])
  tampil()
  await userEvent.type(screen.getByLabelText('Cari AHSP'), 'Lisplang GRC')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah analisa baru' }))
  const d = screen.getByRole('dialog', { name: 'Analisa baru' })
  expect(within(d).getByLabelText('Kode')).toHaveValue('KST-0002')
  await userEvent.type(within(d).getByLabelText('Satuan analisa'), 'm1')
  await userEvent.click(within(d).getByRole('button', { name: 'Bahan baru' }))
  await userEvent.type(within(d).getByLabelText('Nama bahan baru'), 'Sekrup GRC')
  await userEvent.type(within(d).getByLabelText('Satuan bahan baru'), 'bh')
  await userEvent.type(within(d).getByLabelText('Harga dasar bahan baru'), '300')
  await userEvent.type(within(d).getByLabelText('Koefisien Sekrup GRC'), '8')
  await userEvent.click(within(d).getByRole('button', { name: 'Simpan & pakai di RAB' }))
  await waitFor(() => expect(pustaka.simpanAhspCustom).toHaveBeenCalled())
  expect((pustaka.imporSumberDaya as Mock).mock.calls[0][0][0].kode).toBe('SDK-0002')
  expect((pustaka.simpanAhspCustom as Mock).mock.calls[0][0]).toMatchObject({ kode: 'KST-0003', komponen: [{ kode_sumber_daya: 'SDK-0002', koefisien: '8' }] })
})
