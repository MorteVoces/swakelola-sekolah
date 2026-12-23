import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, type Mock } from 'vitest'
import { BarisTambahItem } from './BarisTambahItem'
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
  { id: 's4', kantor_id: 'k1', pustaka_id: 'pJabar', kode: 'L.02', nama: 'Tukang batu', jenis: 'upah', satuan: 'OH' },
  { id: 's5', kantor_id: 'k1', pustaka_id: 'pJabar', kode: 'L.03', nama: 'Tukang kayu', jenis: 'upah', satuan: 'OH' },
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
  simpanAhsp: vi.fn(),
  imporSumberDaya: vi.fn(),
  daftarAhsp: vi.fn(),
  daftarSumberDaya: vi.fn(),
}))

const sumber = (a: AhspLengkap) => (a.pustaka_id === 'pCustom' ? 'custom' : 'resmi') as 'resmi' | 'custom'
function tampil(o: { onSelesai?: () => void; kelompok?: string } = {}) {
  const onSelesai = o.onSelesai ?? vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <table><tbody>
        <BarisTambahItem proyekId="p1" menuId="m1" namaMenu="Ruang Kelas" urutan={4} kolom={9} daerah="Kota Bogor" tahun={2026}
          pustakaAcuan="pJabar" ahsp={AHSP} sumber={sumber} kelompokAda={['Pekerjaan atap']} onSelesai={onSelesai} kelompok={o.kelompok} />
      </tbody></table>
    </QueryClientProvider>,
  )
  return { onSelesai }
}
const kode = (di = 'Ruang Kelas') => screen.getByRole('combobox', { name: `Kode analisa item baru di ${di}` })
const uraian = (di = 'Ruang Kelas') => screen.getByRole('textbox', { name: `Uraian item baru di ${di}` })

beforeEach(() => {
  vi.clearAllMocks()
  ;(rab.simpanItem as Mock).mockResolvedValue(undefined)
  ;(pustaka.daftarSumberDaya as Mock).mockResolvedValue(SD)
})

test('kode analisa di kolom sendiri: cari lalu pilih = uraian terisi (bila kosong), satuan & harga ikut analisa, Enter menyimpan', async () => {
  const { onSelesai } = tampil()
  await userEvent.type(kode(), 'rangka')
  await userEvent.click(screen.getByRole('option', { name: /\[A\.4\.1\] - Pasang rangka atap baja ringan/ }))
  expect(screen.getByText('A.4.1')).toBeInTheDocument()
  expect(uraian()).toHaveValue('Pasang rangka atap baja ringan')
  expect(screen.getByText('m2')).toBeInTheDocument()
  expect(screen.queryByLabelText('Harga satuan item baru di Ruang Kelas')).toBeNull()
  await userEvent.type(screen.getByLabelText('Volume item baru di Ruang Kelas'), '24,5{Enter}')
  await waitFor(() => expect(rab.simpanItem).toHaveBeenCalledWith({
    proyek_id: 'p1', menu_id: 'm1', urutan: 4, ahsp_id: 'a1', uraian: 'Pasang rangka atap baja ringan', satuan: 'm2',
    volume: '24.5', harga_manual: null,
  }))
  expect(onSelesai).toHaveBeenCalled()
  await waitFor(() => expect(uraian()).toHaveValue(''))
  expect(kode()).toHaveFocus()
})

test('uraian bebas: nama yang diketik tetap dipakai walau analisanya dipilih dari pustaka', async () => {
  tampil()
  await userEvent.type(uraian(), 'Rangka atap selasar depan')
  await userEvent.click(kode())
  // kode kosong: saran diambil dari uraian
  await userEvent.click(screen.getByRole('option', { name: /\[A\.4\.1\]/ }))
  expect(uraian()).toHaveValue('Rangka atap selasar depan')
  await userEvent.type(screen.getByLabelText('Volume item baru di Ruang Kelas'), '3{Enter}')
  await waitFor(() => expect(rab.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ ahsp_id: 'a1', uraian: 'Rangka atap selasar depan', satuan: 'm2' })))
})

test('mengetik uraian tidak memunculkan daftar AHSP', async () => {
  tampil()
  await userEvent.type(uraian(), 'rangka')
  expect(screen.queryByRole('listbox', { name: 'Pilihan analisa' })).toBeNull()
})

test('panah bawah lalu Enter memilih AHSP tanpa mouse', async () => {
  tampil()
  await userEvent.type(kode(), 'lisplang')
  await userEvent.keyboard('{ArrowDown}{Enter}')
  expect(uraian()).toHaveValue('Cat lisplang kayu')
  expect(screen.getByText('KST-0001')).toBeInTheDocument()
  expect(rab.simpanItem).not.toHaveBeenCalled()
})

test('tanpa analisa = harga diketik langsung; satuan dipilih dari dropdown; kelompok bisa diisi', async () => {
  tampil()
  await userEvent.type(uraian(), 'Papan nama proyek')
  await userEvent.selectOptions(screen.getByLabelText('Satuan item baru di Ruang Kelas'), 'set')
  await userEvent.type(screen.getByLabelText('Harga satuan item baru di Ruang Kelas'), '750.000')
  await userEvent.type(screen.getByLabelText('Volume item baru di Ruang Kelas'), '1')
  expect(screen.getByTestId('jumlah-baru-m1')).toHaveTextContent('750.000')
  await userEvent.type(screen.getByLabelText('Kelompok item baru di Ruang Kelas'), 'Pekerjaan persiapan')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah item ke Ruang Kelas' }))
  await waitFor(() => expect(rab.simpanItem).toHaveBeenCalledWith(expect.objectContaining({
    ahsp_id: null, uraian: 'Papan nama proyek', satuan: 'set', harga_manual: 750000, volume: '1', kelompok: 'Pekerjaan persiapan',
  })))
})

test('satuan item tanpa analisa yang tidak dipilih dianggap ls', async () => {
  tampil()
  await userEvent.type(uraian(), 'Mobilisasi')
  await userEvent.type(screen.getByLabelText('Harga satuan item baru di Ruang Kelas'), '1000000')
  await userEvent.type(screen.getByLabelText('Volume item baru di Ruang Kelas'), '1{Enter}')
  await waitFor(() => expect(rab.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ satuan: 'ls' })))
})

test('ditambah dari judul/sub judul: kelompok ikut judulnya, tanpa isian kelompok', async () => {
  tampil({ kelompok: 'Pekerjaan beton › Sloof' })
  expect(screen.queryByLabelText(/Kelompok item baru/)).toBeNull()
  expect(screen.getByText('Masuk ke Pekerjaan beton › Sloof')).toBeInTheDocument()
  await userEvent.type(uraian('Sloof'), 'Bekisting sloof')
  await userEvent.type(screen.getByLabelText('Harga satuan item baru di Sloof'), '50000')
  await userEvent.type(screen.getByLabelText('Volume item baru di Sloof'), '2{Enter}')
  await waitFor(() => expect(rab.simpanItem).toHaveBeenCalledWith(expect.objectContaining({ uraian: 'Bekisting sloof', kelompok: 'Pekerjaan beton › Sloof' })))
})

test('belum pilih analisa dan belum isi harga: tidak disimpan, ada petunjuk', async () => {
  tampil()
  await userEvent.type(uraian(), 'Talang{Enter}')
  expect(rab.simpanItem).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent('Isi harga satuan atau pilih kode analisa')
})

test('Esc mengosongkan baris', async () => {
  tampil()
  await userEvent.type(uraian(), 'Talang')
  await userEvent.type(kode(), 'tal')
  await userEvent.keyboard('{Escape}{Escape}')
  expect(uraian()).toHaveValue('')
  expect(kode()).toHaveValue('')
})

test('analisa tidak ditemukan: tawarkan buat analisa baru', async () => {
  tampil()
  await userEvent.type(kode(), 'lisplang GRC')
  expect(screen.getByRole('option', { name: 'Buat analisa baru "lisplang GRC"' })).toBeInTheDocument()
})

test('analisa baru di tempat: kode per kategori, tenaga kerja sudah disiapkan, simpan ke AHSP custom lalu langsung terpilih', async () => {
  const baru = { id: 'a9', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'ATP-0001', uraian: 'Lisplang GRC', satuan: 'm1', komponen: [] }
  ;(pustaka.simpanAhsp as Mock).mockResolvedValue(undefined)
  ;(pustaka.daftarAhsp as Mock).mockResolvedValueOnce(AHSP).mockResolvedValue([...AHSP, baru])
  tampil()
  await userEvent.type(kode(), 'Lisplang GRC')
  await userEvent.click(screen.getByRole('option', { name: 'Buat analisa baru "Lisplang GRC"' }))
  const d = screen.getByRole('dialog', { name: 'Analisa baru' })
  // kategori ditebak dari uraian; kode mengikuti kategori
  expect(within(d).getByLabelText('Kategori pekerjaan')).toHaveValue('Pekerjaan atap')
  expect(within(d).getByLabelText('Kode')).toHaveValue('ATP-0001')
  await userEvent.selectOptions(within(d).getByLabelText('Kategori pekerjaan'), 'Pekerjaan beton')
  expect(within(d).getByLabelText('Kode')).toHaveValue('BTN-0001')
  await userEvent.selectOptions(within(d).getByLabelText('Kategori pekerjaan'), 'Pekerjaan atap')
  expect(within(d).getByLabelText('Uraian analisa')).toHaveValue('Lisplang GRC')
  await userEvent.selectOptions(within(d).getByLabelText('Satuan analisa'), 'm1')
  // tenaga kerja bawaan dari pustaka acuan (bukan DKI); tinggal isi koefisien
  expect(within(d).getByLabelText('Koefisien Pekerja')).toHaveValue('')
  expect(within(d).getByLabelText('Koefisien Tukang batu')).toHaveValue('')
  expect(within(d).queryByLabelText('Koefisien Pekerja DKI')).toBeNull()
  await userEvent.type(within(d).getByLabelText('Koefisien Pekerja'), '0,1')
  expect(within(d).getByTestId('analisa-D')).toHaveTextContent('10.000')
  await userEvent.click(within(d).getByRole('button', { name: 'Simpan & pakai di RAB' }))
  await waitFor(() => expect(pustaka.simpanAhsp).toHaveBeenCalledWith(
    { kode: 'ATP-0001', uraian: 'Lisplang GRC', satuan: 'm1', overhead_persen: 0, komponen: [{ sumber_daya_id: 's1', koefisien: '0.1' }] }, 'pCustom'))
  expect(pustaka.imporSumberDaya).not.toHaveBeenCalled()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getByText(/ATP-0001/)).toBeInTheDocument()
  expect(uraian()).toHaveValue('Lisplang GRC')
})

test('analisa baru: tenaga bawaan bisa diganti; pilih dari pencarian tidak menggandakan baris', async () => {
  tampil()
  await userEvent.type(kode(), 'Lisplang GRC')
  await userEvent.click(screen.getByRole('option', { name: 'Buat analisa baru "Lisplang GRC"' }))
  const d = screen.getByRole('dialog', { name: 'Analisa baru' })
  await userEvent.selectOptions(within(d).getByLabelText('Ganti Tukang batu'), 'L.03 · Tukang kayu')
  expect(within(d).getByLabelText('Koefisien Tukang kayu')).toBeInTheDocument()
  expect(within(d).queryByLabelText('Koefisien Tukang batu')).toBeNull()
  await userEvent.type(within(d).getByLabelText('Cari tenaga kerja'), 'pekerja')
  await userEvent.click(within(d).getByRole('button', { name: /L\.01 · Pekerja/ }))
  expect(within(d).getAllByLabelText('Koefisien Pekerja')).toHaveLength(1)
})

test('analisa baru dengan bahan yang belum ada: bahan disimpan dulu dengan kode SDK', async () => {
  const baru = { id: 'a9', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'ATP-0001', uraian: 'Lisplang GRC', satuan: 'm1', komponen: [] }
  ;(pustaka.imporSumberDaya as Mock).mockResolvedValue(undefined)
  ;(pustaka.simpanAhsp as Mock).mockResolvedValue(undefined)
  ;(pustaka.daftarAhsp as Mock).mockResolvedValueOnce(AHSP).mockResolvedValue([...AHSP, baru])
  tampil()
  await userEvent.type(kode(), 'Lisplang GRC')
  await userEvent.click(screen.getByRole('option', { name: 'Buat analisa baru "Lisplang GRC"' }))
  const d = screen.getByRole('dialog', { name: 'Analisa baru' })
  await userEvent.selectOptions(within(d).getByLabelText('Satuan analisa'), 'm1')
  await userEvent.click(within(d).getByRole('button', { name: 'Material baru' }))
  await userEvent.type(within(d).getByLabelText('Nama material baru'), 'Sekrup GRC')
  await userEvent.selectOptions(within(d).getByLabelText('Satuan material baru'), 'bh')
  await userEvent.type(within(d).getByLabelText('Harga dasar material baru'), '300')
  await userEvent.type(within(d).getByLabelText('Koefisien Sekrup GRC'), '8')
  await userEvent.click(within(d).getByRole('button', { name: 'Simpan & pakai di RAB' }))
  await waitFor(() => expect(pustaka.imporSumberDaya).toHaveBeenCalledWith(
    [{ kode: 'SDK-0001', nama: 'Sekrup GRC', jenis: 'bahan', satuan: 'bh', harga: 300n }], 'Kota Bogor', 2026, 'pCustom'))
  expect(pustaka.simpanAhsp).toHaveBeenCalledWith(
    { kode: 'ATP-0001', uraian: 'Lisplang GRC', satuan: 'm1', overhead_persen: 0, komponen: [{ kode_sumber_daya: 'SDK-0001', koefisien: '8' }] }, 'pCustom')
})

test('kode usulan yang ternyata sudah dipakai orang lain (daftar di HP basi) dinaikkan, analisa lain tidak tertimpa', async () => {
  const milikLain = { id: 'a8', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'ATP-0001', uraian: 'Talang PVC', satuan: 'm1', komponen: [] }
  const baru = { id: 'a9', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'ATP-0002', uraian: 'Lisplang GRC', satuan: 'm1', komponen: [] }
  ;(pustaka.simpanAhsp as Mock).mockResolvedValue(undefined)
  ;(pustaka.imporSumberDaya as Mock).mockResolvedValue(undefined)
  ;(pustaka.daftarAhsp as Mock).mockResolvedValueOnce([...AHSP, milikLain]).mockResolvedValue([...AHSP, milikLain, baru])
  ;(pustaka.daftarSumberDaya as Mock).mockResolvedValue([...SD, { id: 's9', kantor_id: 'k1', pustaka_id: 'pCustom', kode: 'SDK-0001', nama: 'Lem', jenis: 'bahan', satuan: 'kg' }])
  tampil()
  await userEvent.type(kode(), 'Lisplang GRC')
  await userEvent.click(screen.getByRole('option', { name: 'Buat analisa baru "Lisplang GRC"' }))
  const d = screen.getByRole('dialog', { name: 'Analisa baru' })
  expect(within(d).getByLabelText('Kode')).toHaveValue('ATP-0001')
  await userEvent.selectOptions(within(d).getByLabelText('Satuan analisa'), 'm1')
  await userEvent.click(within(d).getByRole('button', { name: 'Material baru' }))
  await userEvent.type(within(d).getByLabelText('Nama material baru'), 'Sekrup GRC')
  await userEvent.selectOptions(within(d).getByLabelText('Satuan material baru'), 'bh')
  await userEvent.type(within(d).getByLabelText('Harga dasar material baru'), '300')
  await userEvent.type(within(d).getByLabelText('Koefisien Sekrup GRC'), '8')
  await userEvent.click(within(d).getByRole('button', { name: 'Simpan & pakai di RAB' }))
  await waitFor(() => expect(pustaka.simpanAhsp).toHaveBeenCalled())
  expect((pustaka.imporSumberDaya as Mock).mock.calls[0][0][0].kode).toBe('SDK-0002')
  expect((pustaka.simpanAhsp as Mock).mock.calls[0][0]).toMatchObject({ kode: 'ATP-0002', komponen: [{ kode_sumber_daya: 'SDK-0002', koefisien: '8' }] })
})
