import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, type Mock } from 'vitest'
import type { Foto } from '../../lib/db-types'
import { GaleriPintar } from './GaleriPintar'
import { simpanCco } from '../cco/api-cco'
import * as api from './api-galeri'

vi.mock('./api-galeri', () => ({ buatGrup: vi.fn(), hapusGrup: vi.fn(), masukGrup: vi.fn(), keluarGrup: vi.fn(), aturTanggalLaporan: vi.fn(), pakaiTanggal: vi.fn(), pakaiItem: vi.fn(), pakaiCco: vi.fn() }))

vi.mock('../cco/api-cco', () => ({ simpanCco: vi.fn() }))
const F = (id: string, tanggal: string, keterangan: string): Foto => ({
  id, proyek_id: 'p1', menu_id: 'm1', rab_item_id: null, tahap: 'progres', arah: null, keterangan, diambil_pada: `${tanggal}T02:00:00Z`, tanggal_laporan: null,
  lat: null, lng: null, sumber: 'kamera', path: `p1/${id}.webp`, path_thumb: `p1/${id}-t.webp`, ukuran_byte: 1, dibuat_oleh: 'u1', dibuat_pada: `${tanggal}T02:00:00Z`,
})
const FOTO = [F('f1', '2026-08-04', 'Bongkar plafon'), F('f2', '2026-08-05', 'Rangka atap'), F('f3', '2026-08-12', 'Pasang genteng')]
const GRUP = { grup: [{ id: 'g1', proyek_id: 'p1', nama: 'Atap', dibuat_pada: '' }], isi: [{ grup_id: 'g1', foto_id: 'f2' }] }
const CCO = [
  { id: 'c1', nomor: 'CCO-01', tanggal: '2026-08-10', status: 'disetujui' as const },
  { id: 'c2', nomor: 'CCO-02', tanggal: '2026-08-20', status: 'draf' as const },
  { id: 'c3', nomor: '', tanggal: '2026-08-21', status: 'usulan' as const },
]

function tampil(o: { cco?: typeof CCO; boleh?: boolean; tampilan?: 'grup' | 'semua'; tanggalLaporan?: Set<string> } = {}) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <GaleriPintar proyekId="p1" foto={FOTO} url={new Map(FOTO.map((f) => [f.path_thumb, `https://cdn/${f.id}`]))} mulai="2026-08-03" nMinggu={4}
        menu={[{ id: 'm1', nama: 'Ruang kelas 1', urutan: 1 }]} item={[{ id: 'i1', menu_id: 'm1', uraian: 'Pasang rangka atap' }]}
        grup={GRUP} cco={o.cco ?? CCO} tanggalLaporan={o.tanggalLaporan} boleh={o.boleh ?? true} tampilan={o.tampilan ?? 'grup'} label={(f) => f.keterangan} onBuka={vi.fn()} />
    </QueryClientProvider>,
  )
}
beforeEach(() => vi.clearAllMocks())

test('per grup: grup sendiri lalu foto per minggu (terbaru di atas); panel samping menampilkan jumlah', () => {
  tampil()
  const nav = screen.getByRole('navigation', { name: 'Grup foto' })
  expect(within(nav).getByRole('button', { name: 'Semua foto (3)' })).toBeInTheDocument()
  expect(within(nav).getByRole('button', { name: 'Minggu ke-2 (1)' })).toBeInTheDocument()
  expect(within(nav).getByRole('button', { name: 'Minggu ke-1 (2)' })).toBeInTheDocument()
  expect(within(nav).getByRole('button', { name: 'Atap (1)' })).toBeInTheDocument()
  const judul = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))
  expect(judul.filter((x) => x === 'Atap' || x?.startsWith('Minggu'))).toEqual(['Atap', 'Minggu ke-2', 'Minggu ke-1'])
  expect(within(screen.getByRole('region', { name: 'Minggu ke-1' })).getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual(['Rangka atap', 'Bongkar plafon'])
})

test('pilih banyak lalu kirim ke laporan harian tanggal lain', async () => {
  ;(api.pakaiTanggal as Mock).mockResolvedValue(undefined)
  tampil()
  const m1 = screen.getByRole('region', { name: 'Minggu ke-1' })
  await userEvent.click(within(m1).getByRole('button', { name: 'Pilih semua foto Minggu ke-1' }))
  const bar = screen.getByRole('region', { name: 'Foto terpilih' })
  expect(bar).toHaveTextContent('2 foto dipilih')
  await userEvent.click(within(bar).getByRole('button', { name: 'Laporan harian' }))
  const dlg = screen.getByRole('dialog', { name: 'Masukkan 2 foto ke laporan harian' })
  const t = within(dlg).getByLabelText('Tanggal laporan')
  await userEvent.clear(t)
  await userEvent.type(t, '2026-08-07')
  await userEvent.click(within(dlg).getByRole('button', { name: 'Masukkan' }))
  await waitFor(() => expect(api.pakaiTanggal).toHaveBeenCalledWith('p1', ['f1', 'f2'], '2026-08-07'))
  expect(await screen.findByText('2 foto masuk laporan harian 7 Agustus 2026.')).toBeInTheDocument()
})

test('seret foto ke grup di panel samping memasukkannya ke grup itu', async () => {
  ;(api.masukGrup as Mock).mockResolvedValue(undefined)
  tampil()
  const ubin = within(screen.getByRole('region', { name: 'Minggu ke-2' })).getByRole('img', { name: 'Pasang genteng' }).closest('li')!
  expect(ubin).toHaveAttribute('draggable', 'true')
  fireEvent.dragStart(ubin, { dataTransfer: { setData: vi.fn() } })
  fireEvent.drop(within(screen.getByRole('navigation', { name: 'Grup foto' })).getByRole('button', { name: 'Atap (1)' }), { dataTransfer: {} })
  await waitFor(() => expect(api.masukGrup).toHaveBeenCalledWith('p1', 'g1', ['f3']))
})

test('grup baru dari foto terpilih', async () => {
  ;(api.buatGrup as Mock).mockResolvedValue('g2')
  ;(api.masukGrup as Mock).mockResolvedValue(undefined)
  tampil()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih foto Pasang genteng' }))
  await userEvent.click(within(screen.getByRole('region', { name: 'Foto terpilih' })).getByRole('button', { name: 'Grup' }))
  const dlg = screen.getByRole('dialog', { name: 'Masukkan 1 foto ke grup' })
  await userEvent.type(within(dlg).getByLabelText('Nama grup baru'), 'Genteng')
  await userEvent.click(within(dlg).getByRole('button', { name: 'Buat grup' }))
  await waitFor(() => expect(api.masukGrup).toHaveBeenCalledWith('p1', 'g2', ['f3']))
  expect(api.buatGrup).toHaveBeenCalledWith('p1', 'Genteng')
})

test('kirim ke laporan mingguan: cukup pilih minggunya; ditempel di hari pertama yang punya laporan', async () => {
  ;(api.pakaiTanggal as Mock).mockResolvedValue(undefined)
  tampil()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih foto Bongkar plafon' }))
  await userEvent.click(within(screen.getByRole('region', { name: 'Foto terpilih' })).getByRole('button', { name: 'Laporan mingguan' }))
  const dlg = screen.getByRole('dialog', { name: 'Masukkan 1 foto ke laporan mingguan' })
  await userEvent.selectOptions(within(dlg).getByLabelText('Minggu'), '3')
  await userEvent.click(within(dlg).getByRole('button', { name: 'Masukkan' }))
  await waitFor(() => expect(api.pakaiTanggal).toHaveBeenCalledWith('p1', ['f1'], '2026-08-17'))
})

test('kirim ke backup volume: foto ditandai item pekerjaan (ruang ikut item)', async () => {
  ;(api.pakaiItem as Mock).mockResolvedValue(undefined)
  tampil()
  // foto yang ada di dua grup tampil dua kali; mencentang salah satunya memilih foto yang sama
  await userEvent.click(within(screen.getByRole('region', { name: 'Minggu ke-1' })).getByRole('checkbox', { name: 'Pilih foto Rangka atap' }))
  expect(within(screen.getByRole('region', { name: 'Atap' })).getByRole('checkbox', { name: 'Pilih foto Rangka atap' })).toBeChecked()
  await userEvent.click(within(screen.getByRole('region', { name: 'Foto terpilih' })).getByRole('button', { name: 'Backup volume' }))
  const dlg = screen.getByRole('dialog', { name: 'Masukkan 1 foto ke Backup volume' })
  await userEvent.type(within(dlg).getByLabelText('Cari item pekerjaan'), 'rangka kelas')
  await userEvent.click(within(dlg).getByRole('button', { name: /Pasang rangka atap/ }))
  await waitFor(() => expect(api.pakaiItem).toHaveBeenCalledWith('p1', ['f2'], 'i1', 'm1'))
})

test('klik grup di panel samping menampilkan isi grup saja; foto bisa dikeluarkan dari grup', async () => {
  ;(api.keluarGrup as Mock).mockResolvedValue(undefined)
  tampil()
  await userEvent.click(within(screen.getByRole('navigation', { name: 'Grup foto' })).getByRole('button', { name: 'Atap (1)' }))
  expect(screen.queryByRole('region', { name: 'Minggu ke-2' })).toBeNull()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih foto Rangka atap' }))
  await userEvent.click(within(screen.getByRole('region', { name: 'Foto terpilih' })).getByRole('button', { name: 'Keluarkan dari Atap' }))
  await waitFor(() => expect(api.keluarGrup).toHaveBeenCalledWith('g1', ['f2']))
})

test('yang tidak berhak hanya melihat: tanpa centang, tanpa target kirim, ubin tidak bisa diseret', () => {
  tampil({ boleh: false })
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Laporan harian' })).toBeNull()
  expect(screen.getByRole('img', { name: 'Pasang genteng' }).closest('li')).not.toHaveAttribute('draggable', 'true')
})

test('semua foto: satu daftar rata, terbaru dulu', () => {
  tampil({ tampilan: 'semua' })
  const r = screen.getByRole('region', { name: 'Semua foto' })
  expect(within(r).getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual(['Pasang genteng', 'Rangka atap', 'Bongkar plafon'])
})

test('foto yang belum masuk laporan mana pun dikelompokkan paling atas; tiap foto menampilkan pemakaiannya', async () => {
  tampil({ tanggalLaporan: new Set(['2026-08-04']) })
  const nav = screen.getByRole('navigation', { name: 'Grup foto' })
  expect(within(nav).getByRole('button', { name: 'Minggu ke-1 (1)' })).toBeInTheDocument()
  expect(within(nav).queryByRole('button', { name: /Minggu ke-2/ })).toBeNull()
  expect(screen.getAllByRole('region')[0]).toHaveAccessibleName('Belum dipakai')
  expect(within(screen.getByRole('region', { name: 'Minggu ke-1' })).getByText('Harian 4 Agu')).toBeInTheDocument()
  await userEvent.click(within(nav).getByRole('button', { name: 'Belum dipakai (2)' }))
  expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Belum dipakai'])
  expect(screen.getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual(['Pasang genteng', 'Rangka atap'])
})

test('grup baru bisa dibuat dulu tanpa memilih foto', async () => {
  ;(api.buatGrup as Mock).mockResolvedValue('g2')
  tampil()
  await userEvent.click(screen.getByRole('button', { name: '+ Grup baru' }))
  await userEvent.type(screen.getByLabelText('Nama grup'), 'Genteng')
  await userEvent.click(screen.getByRole('button', { name: 'Buat grup' }))
  await waitFor(() => expect(api.buatGrup).toHaveBeenCalledWith('p1', 'Genteng'))
})

test('pindahkan: foto lepas dari tanggal lamanya', async () => {
  ;(api.aturTanggalLaporan as Mock).mockResolvedValue(undefined)
  tampil({ tanggalLaporan: new Set(['2026-08-04', '2026-08-12']) })
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih foto Bongkar plafon' }))
  await userEvent.click(within(screen.getByRole('region', { name: 'Foto terpilih' })).getByRole('button', { name: 'Laporan mingguan' }))
  const dlg = screen.getByRole('dialog', { name: 'Masukkan 1 foto ke laporan mingguan' })
  await userEvent.selectOptions(within(dlg).getByLabelText('Minggu'), '2')
  await userEvent.click(within(dlg).getByRole('button', { name: 'Pindahkan' }))
  await waitFor(() => expect(api.aturTanggalLaporan).toHaveBeenCalledWith(['f1'], '2026-08-12'))
  expect(api.pakaiTanggal).not.toHaveBeenCalled()
})

const seretKeCco = () => {
  fireEvent.dragStart(screen.getByRole('img', { name: 'Pasang genteng' }).closest('li')!, { dataTransfer: { setData: vi.fn() } })
  fireEvent.drop(within(screen.getByRole('navigation', { name: 'Grup foto' })).getByRole('button', { name: 'CCO' }), { dataTransfer: {} })
}

test('foto ke CCO: beberapa CCO terbuka = tinggal tap; yang disetujui tidak ditawarkan', async () => {
  ;(api.pakaiCco as Mock).mockResolvedValue(undefined)
  tampil()
  seretKeCco()
  const dlg = screen.getByRole('dialog', { name: 'Masukkan 1 foto ke CCO' })
  expect(within(dlg).getAllByRole('listitem').map((o) => o.textContent)).toEqual(['CCO-02 (draf)', 'CCO 21 Agu'])
  await userEvent.click(within(dlg).getByRole('button', { name: 'CCO-02 (draf)' }))
  await waitFor(() => expect(api.pakaiCco).toHaveBeenCalledWith('p1', ['f3'], 'c2'))
  expect(await screen.findByText('1 foto masuk CCO-02.')).toBeInTheDocument()
})

test('foto ke CCO: satu CCO terbuka langsung masuk; belum ada = draf baru dibuat sendiri', async () => {
  ;(api.pakaiCco as Mock).mockResolvedValue(undefined)
  ;(simpanCco as Mock).mockResolvedValue('baru')
  const { unmount } = tampil({ cco: CCO.slice(0, 2) })
  seretKeCco()
  await waitFor(() => expect(api.pakaiCco).toHaveBeenCalledWith('p1', ['f3'], 'c2'))
  expect(screen.queryByRole('dialog')).toBeNull()
  unmount()
  tampil({ cco: CCO.slice(0, 1) })
  seretKeCco()
  await waitFor(() => expect(simpanCco).toHaveBeenCalledWith(expect.objectContaining({ proyek_id: 'p1', nomor: 'CCO-02', status: 'draf', foto: ['f3'] }), []))
  expect(await screen.findByText('1 foto masuk draf baru CCO-02.')).toBeInTheDocument()
})

test('HP: satu tombol "Masukkan ke…" membuka daftar tujuan', async () => {
  tampil()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih foto Pasang genteng' }))
  await userEvent.click(screen.getByRole('button', { name: 'Masukkan ke…' }))
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Masukkan 1 foto ke' })).getByRole('button', { name: 'Laporan harian' }))
  expect(screen.getByRole('dialog', { name: 'Masukkan 1 foto ke laporan harian' })).toBeInTheDocument()
})
