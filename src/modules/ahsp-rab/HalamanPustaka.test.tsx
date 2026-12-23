import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { HalamanPustaka } from './HalamanPustaka'
import * as api from './api-pustaka'
import * as io from './excel-io'

vi.mock('./excel-io', () => ({ bacaSheet: vi.fn(), unduhTemplate: vi.fn() }))
vi.mock('./api-pustaka', () => ({
  useSumberDaya: vi.fn(),
  useHargaDasar: vi.fn(),
  useDaerahTahun: vi.fn(),
  useAhsp: vi.fn(),
  useBolehKelolaPustaka: vi.fn(),
  usePustaka: vi.fn(),
  buatPustaka: vi.fn(),
  simpanSumberDaya: vi.fn(),
  simpanHargaDasar: vi.fn(),
  simpanAhsp: vi.fn(),
  imporSumberDaya: vi.fn(),
  imporAhsp: vi.fn(),
  daftarAhsp: vi.fn(),
  daftarSumberDaya: vi.fn(),
}))

const sd = (id: string, kode: string, jenis: 'bahan' | 'upah', satuan: string) => ({
  id, kantor_id: 'k1', pustaka_id: 'pJabar', kode, nama: kode, jenis, satuan, dibuat_oleh: null, dibuat_pada: '',
})
const PUSTAKA = [
  { id: 'pJabar', kantor_id: 'k1', nama: 'SE 30/2025 Jawa Barat', jenis: 'acuan', dibuat_pada: '' },
  { id: 'pCustom', kantor_id: 'k1', nama: 'Custom', jenis: 'custom', dibuat_pada: '' },
]
const SD = [
  sd('b', 'M.BATA', 'bahan', 'bh'), sd('s', 'M.SEMEN', 'bahan', 'kg'), sd('p', 'M.PASIR', 'bahan', 'm3'),
  sd('l1', 'L.PEKERJA', 'upah', 'OH'), sd('l2', 'L.TUKANG', 'upah', 'OH'), sd('l3', 'L.KEPALA', 'upah', 'OH'), sd('l4', 'L.MANDOR', 'upah', 'OH'),
]
const HARGA: Record<string, number> = { b: 750, s: 1300, p: 270000, l1: 105000, l2: 120000, l3: 130000, l4: 135000 }
const KOEF: Record<string, string> = { b: '70', s: '11.5', p: '0.043', l1: '0.3', l2: '0.1', l3: '0.01', l4: '0.015' }
const AHSP = [{
  id: 'a1', kantor_id: 'k1', pustaka_id: 'pJabar', kode: 'A.1', uraian: 'Pasangan bata', satuan: 'm2', dibuat_oleh: null, dibuat_pada: '',
  komponen: Object.keys(KOEF).map((id) => ({ ahsp_id: 'a1', sumber_daya_id: id, koefisien: KOEF[id] })),
}]

function siapkan(o: { boleh?: boolean; tanpaHarga?: string } = {}) {
  ;(api.useSumberDaya as Mock).mockReturnValue({ data: SD, isLoading: false })
  ;(api.useDaerahTahun as Mock).mockReturnValue({ data: [{ daerah: 'Wonogiri', tahun: 2026 }], isLoading: false })
  ;(api.useHargaDasar as Mock).mockReturnValue({
    data: Object.keys(HARGA).filter((id) => id !== o.tanpaHarga).map((id) => ({ sumber_daya_id: id, daerah: 'Wonogiri', tahun: 2026, harga: HARGA[id] })),
    isLoading: false,
  })
  ;(api.useAhsp as Mock).mockReturnValue({ data: AHSP, isLoading: false })
  ;(api.useBolehKelolaPustaka as Mock).mockReturnValue(o.boleh ?? true)
  ;(api.usePustaka as Mock).mockReturnValue({ data: PUSTAKA, isLoading: false })
}

function tampil(path = '/pustaka/pJabar') {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path="/pustaka" element={<HalamanPustaka />} /><Route path="/pustaka/:pustakaId" element={<HalamanPustaka />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => vi.clearAllMocks())

test('tab AHSP menampilkan harga satuan hasil hitung untuk daerah/tahun terpilih', async () => {
  siapkan()
  tampil()
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  const baris = screen.getByRole('row', { name: /A\.1/ })
  expect(within(baris).getByText('125.885,00')).toBeInTheDocument()
})

test('AHSP dengan harga kurang ditandai dan menyebut kodenya', async () => {
  siapkan({ tanpaHarga: 's' })
  tampil()
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  expect(screen.getByText('Harga belum lengkap: M.SEMEN')).toBeInTheDocument()
})

test('impor Excel dengan galat menampilkan galat per baris dan tidak menyimpan', async () => {
  siapkan()
  ;(io.bacaSheet as Mock).mockResolvedValue([
    ['Kode AHSP', 'Uraian', 'Satuan', 'Kode Sumber Daya', 'Koefisien'],
    ['A.2', 'Plester', 'm2', 'M.SEMEN', '0,25'],
    ['A.2', '', '', 'X.99', '1'],
  ])
  tampil()
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  await userEvent.upload(screen.getByLabelText('Pilih file Excel analisa'), new File(['x'], 'ahsp.xlsx'))
  expect(await screen.findByText('Baris 3: Kode sumber daya X.99 tidak ada di pustaka')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Simpan hasil impor' })).not.toBeInTheDocument()
  expect(api.imporAhsp).not.toHaveBeenCalled()
})

test('impor Excel tanpa galat menampilkan pratinjau lalu menyimpan setelah konfirmasi', async () => {
  siapkan()
  ;(io.bacaSheet as Mock).mockResolvedValue([
    ['Kode AHSP', 'Uraian', 'Satuan', 'Kode Sumber Daya', 'Koefisien'],
    ['A.2', 'Plester', 'm2', 'M.SEMEN', '0,25'],
    ['A.3', 'Acian', 'm2', 'M.SEMEN', '0,1'],
  ])
  ;(api.imporAhsp as Mock).mockResolvedValue(undefined)
  tampil()
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  await userEvent.upload(screen.getByLabelText('Pilih file Excel analisa'), new File(['x'], 'ahsp.xlsx'))
  expect(await screen.findByText('2 analisa siap diimpor')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Simpan hasil impor' }))
  await waitFor(() => expect(api.imporAhsp).toHaveBeenCalledTimes(1))
  expect((api.imporAhsp as Mock).mock.calls[0][0]).toHaveLength(2)
})

test('impor sumber daya menyimpan ke daerah dan tahun terpilih', async () => {
  siapkan()
  ;(io.bacaSheet as Mock).mockResolvedValue([['Kode', 'Uraian', 'Jenis', 'Satuan', 'Harga'], ['M.KAYU', 'Kayu', 'bahan', 'm3', '4.500.000']])
  ;(api.imporSumberDaya as Mock).mockResolvedValue(undefined)
  tampil()
  await userEvent.upload(screen.getByLabelText('Pilih file Excel harga dasar'), new File(['x'], 'sd.xlsx'))
  await userEvent.click(await screen.findByRole('button', { name: 'Simpan hasil impor' }))
  await waitFor(() => expect(api.imporSumberDaya).toHaveBeenCalled())
  const [data, daerah, tahun, pustaka] = (api.imporSumberDaya as Mock).mock.calls[0]
  expect(pustaka).toBe('pJabar')
  expect(data[0]).toMatchObject({ kode: 'M.KAYU', harga: 4500000n })
  expect([daerah, tahun]).toEqual(['Wonogiri', 2026])
})

test('tanpa hak kelola, tombol tambah dan impor tidak tampil', () => {
  siapkan({ boleh: false })
  tampil()
  expect(screen.queryByLabelText('Pilih file Excel harga dasar')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Tambah/ })).not.toBeInTheDocument()
})

test('ganti daerah: kolom harga ikut daerah baru dan harga lama tidak tersimpan ke daerah baru', async () => {
  siapkan()
  ;(api.useHargaDasar as Mock).mockImplementation((daerah: string) => ({
    data: daerah === 'Wonogiri' ? [{ sumber_daya_id: 'b', daerah, tahun: 2026, harga: 750 }] : [],
    isLoading: false,
  }))
  ;(api.simpanHargaDasar as Mock).mockResolvedValue(undefined)
  tampil()
  const harga = screen.getByLabelText('Harga M.BATA')
  await userEvent.clear(harga)
  await userEvent.type(harga, '800')
  const daerah = screen.getByLabelText('Daerah harga')
  await userEvent.clear(daerah)
  await userEvent.type(daerah, 'Jakarta')
  expect(api.simpanHargaDasar).toHaveBeenCalledWith('b', 'Wonogiri', 2026, 800n)
  expect(screen.getByLabelText('Harga M.BATA')).toHaveValue('')
  await userEvent.click(screen.getByLabelText('Harga M.BATA'))
  await userEvent.tab()
  expect(api.simpanHargaDasar).not.toHaveBeenCalledWith('b', 'Jakarta', expect.anything(), expect.anything())
})

test('mengubah pustaka menyegarkan RAB yang sedang dibuka (supaya total konfirmasi tidak basi)', async () => {
  siapkan()
  ;(api.simpanHargaDasar as Mock).mockResolvedValue(undefined)
  const spy = vi.spyOn(QueryClient.prototype, 'invalidateQueries')
  tampil()
  const harga = screen.getByLabelText('Harga M.BATA')
  await userEvent.clear(harga)
  await userEvent.type(harga, '800')
  await userEvent.tab()
  await waitFor(() => expect(spy).toHaveBeenCalled())
  const pred = (spy.mock.calls.at(-1)![0] as unknown as { predicate: (q: { queryKey: unknown[] }) => boolean }).predicate
  expect(pred({ queryKey: ['rab', 'p1'] })).toBe(true)
  spy.mockRestore()
})

test('impor AHSP menyimpan ke pustaka yang sedang dipilih', async () => {
  siapkan()
  ;(io.bacaSheet as Mock).mockResolvedValue([
    ['Kode AHSP', 'Uraian', 'Satuan', 'Kode Sumber Daya', 'Koefisien'], ['B.1', 'Plester', 'm2', 'M.SEMEN', 5],
  ])
  ;(api.imporAhsp as Mock).mockResolvedValue(undefined)
  tampil()
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  await userEvent.upload(screen.getByLabelText('Pilih file Excel analisa'), new File(['x'], 'a.xlsx'))
  await userEvent.click(await screen.findByRole('button', { name: 'Simpan hasil impor' }))
  await waitFor(() => expect(api.imporAhsp).toHaveBeenCalled())
  expect((api.imporAhsp as Mock).mock.calls[0][1]).toBe('pJabar')
})

test('membuka Pustaka AHSP menampilkan daftar set dulu; isi baru tampil setelah set diklik', async () => {
  siapkan()
  tampil('/pustaka')
  expect(screen.queryByRole('table')).toBeNull()
  const set = screen.getByRole('link', { name: /SE 30\/2025 Jawa Barat/ })
  expect(set).toHaveTextContent('1 analisa')
  expect(set).toHaveTextContent('7 harga dasar')
  expect(screen.getByRole('link', { name: /Custom/ })).toHaveTextContent('0 analisa')
  await userEvent.click(set)
  expect(screen.getByRole('heading', { name: 'SE 30/2025 Jawa Barat' })).toBeInTheDocument()
  expect(screen.getByRole('table')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Semua analisa' }))
  expect(screen.getByRole('link', { name: /Custom/ })).toBeInTheDocument()
})

test('pustaka Custom hanya menampilkan AHSP miliknya', async () => {
  siapkan()
  tampil('/pustaka/pJabar')
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  expect(screen.getByRole('row', { name: /A\.1/ })).toBeInTheDocument()
})

test('pustaka Custom tidak menampilkan AHSP acuan', async () => {
  siapkan()
  tampil('/pustaka/pCustom')
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  expect(screen.queryByRole('row', { name: /A\.1/ })).not.toBeInTheDocument()
})

test('AHSP baru di pustaka Custom: jendela analisa A–F, sumber daya acuan dirujuk dengan id, O&P maks 10%', async () => {
  siapkan()
  ;(api.simpanAhsp as Mock).mockResolvedValue(undefined)
  ;(api.daftarSumberDaya as Mock).mockResolvedValue(SD)
  ;(api.daftarAhsp as Mock).mockResolvedValueOnce(AHSP).mockResolvedValue([...AHSP, { ...AHSP[0], id: 'a9', pustaka_id: 'pCustom', kode: 'KST-0001', komponen: [] }])
  tampil('/pustaka/pCustom')
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  await userEvent.click(screen.getByRole('button', { name: 'Tambah analisa' }))
  const d = screen.getByRole('dialog', { name: 'Analisa baru' })
  expect(within(d).queryByLabelText('Kode')).toBeNull()
  expect(within(d).getByText('KST-0001')).toBeInTheDocument()
  await userEvent.type(within(d).getByLabelText('Uraian analisa'), 'Pekerjaan khusus')
  await userEvent.selectOptions(within(d).getByLabelText('Satuan analisa'), 'ls')
  await userEvent.type(within(d).getByLabelText('Cari material'), 'semen')
  await userEvent.click(within(d).getByRole('button', { name: /^M\.SEMEN M\.SEMEN/ }))
  await userEvent.type(within(d).getByLabelText('Koefisien M.SEMEN'), '2')
  const op = within(d).getByLabelText('Overhead dan keuntungan (%)')
  await userEvent.clear(op)
  await userEvent.type(op, '12')
  expect(within(d).getByText('Isi 0 sampai 10')).toBeInTheDocument()
  expect(within(d).getByRole('button', { name: 'Simpan analisa' })).toBeDisabled()
  await userEvent.clear(op)
  await userEvent.type(op, '10')
  expect(within(d).getByTestId('analisa-E')).toHaveTextContent('260,00')
  expect(within(d).getByTestId('analisa-F')).toHaveTextContent('2.860,00')
  await userEvent.click(within(d).getByRole('button', { name: 'Simpan analisa' }))
  await waitFor(() => expect(api.simpanAhsp).toHaveBeenCalled())
  const [a, pustaka] = (api.simpanAhsp as Mock).mock.calls[0]
  expect(pustaka).toBe('pCustom')
  expect(a).toMatchObject({ kode: 'KST-0001', uraian: 'Pekerjaan khusus', satuan: 'ls', overhead_persen: 10, komponen: [{ sumber_daya_id: 's', koefisien: '2' }] })
})

test('tab AHSP: kolom O&P dan harga satuan F; rincian A–F saat baris dibuka', async () => {
  siapkan()
  ;(api.useAhsp as Mock).mockReturnValue({ data: [{ ...AHSP[0], overhead_persen: '10.00' }], isLoading: false })
  tampil()
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  const baris = screen.getByRole('row', { name: /A\.1/ })
  expect(within(baris).getByText('10%')).toBeInTheDocument()
  expect(within(baris).getByText('138.474,00')).toBeInTheDocument()
  await userEvent.click(baris)
  const t = screen.getByRole('table', { name: 'Analisa A.1' })
  expect(within(t).getByRole('row', { name: /^A Tenaga kerja/ })).toBeInTheDocument()
  expect(within(t).getByRole('row', { name: /^B Material/ })).toBeInTheDocument()
  expect(within(t).getByRole('row', { name: /^D Jumlah/ })).toHaveTextContent('125.885')
  expect(within(t).getByRole('row', { name: /^E Overhead dan keuntungan % 10/ })).toHaveTextContent('12.589,00')
  expect(within(t).getByRole('row', { name: /^F Harga satuan/ })).toHaveTextContent('138.474')
})

test('Ubah AHSP membuka jendela analisa berisi komponen lama; kode tetap', async () => {
  siapkan()
  ;(api.simpanAhsp as Mock).mockResolvedValue(undefined)
  ;(api.daftarSumberDaya as Mock).mockResolvedValue(SD)
  ;(api.daftarAhsp as Mock).mockResolvedValue(AHSP)
  tampil()
  await userEvent.click(screen.getByRole('tab', { name: 'Analisa' }))
  await userEvent.click(screen.getByRole('row', { name: /A\.1/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Ubah analisa' }))
  const d = screen.getByRole('dialog', { name: 'Ubah analisa' })
  expect(within(d).getByLabelText('Kode')).toHaveAttribute('readonly')
  expect(within(d).getByLabelText('Koefisien L.PEKERJA')).toHaveValue('0,3')
  await userEvent.click(within(d).getByRole('button', { name: 'Simpan analisa' }))
  await waitFor(() => expect(api.simpanAhsp).toHaveBeenCalled())
  const [a, pustaka] = (api.simpanAhsp as Mock).mock.calls[0]
  expect(pustaka).toBe('pJabar')
  expect(a).toMatchObject({ kode: 'A.1', overhead_persen: 0 })
  expect(a.komponen).toHaveLength(7)
})

test('membuat pustaka acuan baru', async () => {
  siapkan()
  ;(api.buatPustaka as Mock).mockResolvedValue({ ...PUSTAKA[0], id: 'pDki', nama: 'HSPK DKI 2025' })
  tampil('/pustaka')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah kumpulan analisa resmi' }))
  await userEvent.type(screen.getByLabelText('Nama kumpulan analisa resmi'), 'HSPK DKI 2025')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(api.buatPustaka).toHaveBeenCalledWith('k1', 'HSPK DKI 2025'))
})

describe('Material dan Upah (bug report Morte)', () => {
  const SD_KAT = [
    { ...sd('l1', 'L.01', 'upah', 'OH'), nama: 'Pekerja' },
    { ...sd('b', 'M.01', 'bahan', 'bh'), nama: 'Bata merah', kategori: 'Pasangan & perekat' },
    { ...sd('s', 'M.02', 'bahan', 'kg'), nama: 'Semen PC', kategori: 'Pasangan & perekat' },
    { ...sd('k', 'M.03', 'bahan', 'm2'), nama: 'Keramik 30x30', kategori: 'Penutup lantai' },
  ]
  const siapkanKat = () => { siapkan(); (api.useSumberDaya as Mock).mockReturnValue({ data: SD_KAT, isLoading: false }) }

  test('tab bernama Harga dasar; daftar dikelompokkan per kategori dengan jumlah item', () => {
    siapkanKat()
    tampil()
    expect(screen.getByRole('tab', { name: 'Harga dasar' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('row', { name: /^Upah tenaga kerja · 1 item/ })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /^Pasangan & perekat · 2 item/ })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /^Penutup lantai · 1 item/ })).toBeInTheDocument()
  })

  test('saring jenis dan kategori', async () => {
    siapkanKat()
    tampil()
    await userEvent.click(screen.getByRole('radio', { name: 'Upah' }))
    expect(screen.getByRole('row', { name: /Pekerja/ })).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /Bata merah/ })).toBeNull()
    await userEvent.click(screen.getByRole('radio', { name: 'Semua' }))
    await userEvent.selectOptions(screen.getByLabelText('Kategori'), 'Penutup lantai')
    expect(screen.getByRole('row', { name: /Keramik 30x30/ })).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /Semen PC/ })).toBeNull()
  })

  test('tambah item di kategori: jenis, kategori, dan kode berikutnya terisi; tersimpan dengan kategori', async () => {
    siapkanKat()
    ;(api.imporSumberDaya as Mock).mockResolvedValue(undefined)
    tampil()
    await userEvent.click(screen.getByRole('button', { name: 'Tambah di Pasangan & perekat' }))
    expect(screen.getByLabelText('Jenis')).toHaveValue('bahan')
    expect(screen.getByLabelText('Kategori item')).toHaveValue('Pasangan & perekat')
    expect(screen.getByLabelText('Kode')).toHaveValue('M.04')
    await userEvent.type(screen.getByLabelText('Uraian'), 'Pasir pasang')
    await userEvent.selectOptions(screen.getByLabelText('Satuan'), 'm3')
    await userEvent.type(screen.getByLabelText('Harga dasar', { selector: 'input' }), '270.000')
    await userEvent.click(screen.getByRole('button', { name: 'Simpan item' }))
    await waitFor(() => expect(api.imporSumberDaya).toHaveBeenCalledWith(
      [{ kode: 'M.04', nama: 'Pasir pasang', jenis: 'bahan', satuan: 'm3', harga: 270000n, kategori: 'Pasangan & perekat' }], 'Wonogiri', 2026, 'pJabar'))
  })
})
