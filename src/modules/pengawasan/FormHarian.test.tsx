import type React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, type Mock } from 'vitest'
import { FormHarian } from './HalamanHarian'
import * as api from './api-pengawasan'

vi.mock('./api-pengawasan', async (asli) => ({ ...(await asli<typeof api>()), simpanHarian: vi.fn() }))
vi.mock('./api-foto', () => ({
  useFoto: () => ({ data: [
    { id: 'f1', menu_id: null, tahap: 'progres', keterangan: 'Pasang bata', diambil_pada: '2026-08-05T02:00:00Z', path_thumb: 'p1/f1-t.webp' },
    { id: 'f2', menu_id: null, tahap: 'progres', keterangan: 'Kemarin', diambil_pada: '2026-08-04T02:00:00Z', path_thumb: 'p1/f2-t.webp' },
  ] }),
  useUrlTanda: (ps: string[]) => ({ data: new Map(ps.map((x) => [x, `https://foto.test/${x}`])) }),
}))
vi.mock('react-router-dom', async (asli) => ({ ...(await asli<object>()), Link: ({ to, children, className }: { to: string; children: React.ReactNode; className?: string }) => <a href={to} className={className}>{children}</a> }))

const KOSONG: api.DataPengawasan = { harian: [], tenaga: [], alat: [], material: [], kegiatan: [], jadwal: [], mc0: null, mc0Item: [] }
const ITEM = [{ id: 'i1', uraian: 'Pasangan bata', satuan: 'm2' }]

beforeEach(() => localStorage.clear())

test('mengisi tenaga dan kegiatan lalu menyimpan satu laporan', async () => {
  ;(api.simpanHarian as Mock).mockResolvedValue('terkirim')
  const onSelesai = vi.fn()
  render(<FormHarian proyekId="p1" tanggal="2026-08-05" data={KOSONG} item={ITEM} onBatal={vi.fn()} onSelesai={onSelesai} />)
  await userEvent.type(screen.getByLabelText('Pekerja'), '6')
  await userEvent.type(screen.getByLabelText('Tukang'), '3')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah kegiatan' }))
  await userEvent.selectOptions(screen.getByLabelText('Item pekerjaan'), 'i1')
  await userEvent.type(screen.getByLabelText('Volume'), '12,5')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan laporan' }))
  await waitFor(() => expect(onSelesai).toHaveBeenCalledWith('terkirim'))
  const p = (api.simpanHarian as Mock).mock.calls[0][0] as api.HarianKirim
  expect(p.tanggal).toBe('2026-08-05')
  expect(p.tenaga.filter((t) => t.jumlah > 0)).toEqual([{ jenis: 'pekerja', jumlah: 6 }, { jenis: 'tukang', jumlah: 3 }])
  expect(p.kegiatan).toEqual([{ rab_item_id: 'i1', volume: '12.5' }])
  expect(p.material).toEqual([])
})

test('material lama di laporan tetap dikirim apa adanya; bahan logistik tanggal itu tampil hanya-baca', async () => {
  ;(api.simpanHarian as Mock).mockResolvedValue('terkirim')
  const data = { ...KOSONG,
    harian: [{ id: 'h1', proyek_id: 'p1', tanggal: '2026-08-05', cuaca_pagi: 'cerah' as const, cuaca_siang: 'cerah' as const, cuaca_sore: 'cerah' as const, catatan: '', kendala: '', dibuat_oleh: null }],
    material: [{ id: 'x1', laporan_id: 'h1', nama: 'Semen', satuan: 'zak', volume: 40, keterangan: '' }] }
  const logistik = [{ id: 'mm1', proyek_id: 'p1', tanggal: '2026-08-05', nama: 'Bata merah', satuan: 'bh', jenis: 'masuk' as const, volume: 2000, keterangan: '', nomor_bpb: '' }]
  const onSelesai = vi.fn()
  render(<FormHarian proyekId="p1" tanggal="2026-08-05" data={data} item={ITEM} logistik={logistik} onBatal={vi.fn()} onSelesai={onSelesai} />)
  expect(screen.queryByLabelText('Nama material')).toBeNull()
  expect(screen.getByText(/Bata merah/)).toBeInTheDocument()
  expect(screen.getByText(/Semen/)).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Pekerja'), '2')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan laporan' }))
  await waitFor(() => expect(onSelesai).toHaveBeenCalled())
  const p = (api.simpanHarian as Mock).mock.calls[0][0] as api.HarianKirim
  expect(p.material).toEqual([{ nama: 'Semen', satuan: 'zak', volume: '40', keterangan: '' }])
})

test('kegiatan tanpa volume ditolak dengan pesan', async () => {
  render(<FormHarian proyekId="p1" tanggal="2026-08-05" data={KOSONG} item={ITEM} onBatal={vi.fn()} onSelesai={vi.fn()} />)
  await userEvent.click(screen.getByRole('button', { name: 'Tambah kegiatan' }))
  await userEvent.selectOptions(screen.getByLabelText('Item pekerjaan'), 'i1')
  await userEvent.click(screen.getByRole('button', { name: 'Simpan laporan' }))
  expect(screen.getByText(/perlu item pekerjaan dan volume/)).toBeInTheDocument()
  expect(api.simpanHarian).not.toHaveBeenCalled()
})

test('laporan tanggal yang sudah ada terisi dengan data lamanya', () => {
  const data = { ...KOSONG, harian: [{ id: 'h1', proyek_id: 'p1', tanggal: '2026-08-05', cuaca_pagi: 'hujan' as const, cuaca_siang: null, cuaca_sore: null, catatan: 'Cor kolom', kendala: '', dibuat_oleh: null }],
    tenaga: [{ laporan_id: 'h1', jenis: 'mandor' as const, jumlah: 1 }] }
  render(<FormHarian proyekId="p1" tanggal="2026-08-05" data={data} item={ITEM} onBatal={vi.fn()} onSelesai={vi.fn()} />)
  expect(screen.getByLabelText('Catatan pekerjaan')).toHaveValue('Cor kolom')
  expect(screen.getByLabelText('Mandor')).toHaveValue('1')
  expect(screen.getByLabelText('Cuaca pagi')).toHaveValue('hujan')
})

test('I4: mengganti tanggal ke hari yang sudah punya laporan memuat laporan itu, bukan form kosong', async () => {
  const data = { ...KOSONG, harian: [{ id: 'h1', proyek_id: 'p1', tanggal: '2026-08-05', cuaca_pagi: null, cuaca_siang: null, cuaca_sore: null, catatan: 'Cor kolom', kendala: '', dibuat_oleh: null }] }
  render(<FormHarian proyekId="p1" tanggal="2026-08-06" data={data} item={ITEM} onBatal={vi.fn()} onSelesai={vi.fn()} />)
  const t = screen.getByLabelText('Tanggal')
  await userEvent.clear(t)
  await userEvent.type(t, '2026-08-05')
  expect(screen.getByLabelText('Catatan pekerjaan')).toHaveValue('Cor kolom')
})

test('foto galeri pada tanggal laporan langsung tampil di form, foto tanggal lain tidak', () => {
  render(<FormHarian proyekId="p1" tanggal="2026-08-05" data={KOSONG} item={ITEM} onBatal={vi.fn()} onSelesai={vi.fn()} />)
  expect(screen.getByRole('img', { name: /Pasang bata/ })).toBeInTheDocument()
  expect(screen.queryByRole('img', { name: /Kemarin/ })).toBeNull()
  expect(screen.getByRole('link', { name: 'Tambah foto di galeri' })).toHaveAttribute('href', '/proyek/p1/galeri')
})

test('form harian dikelompokkan dalam lima grup berjudul dengan keterangan kegunaan', () => {
  render(<FormHarian proyekId="p1" tanggal="2026-08-05" data={KOSONG} item={ITEM} onBatal={vi.fn()} onSelesai={vi.fn()} />)
  for (const j of ['Tanggal & cuaca', 'Tenaga kerja', 'Kegiatan & volume', 'Bahan & alat', 'Catatan']) {
    expect(screen.getByRole('region', { name: j })).toBeInTheDocument()
  }
  expect(screen.getAllByText(/^Digunakan untuk:/).length).toBeGreaterThanOrEqual(5)
})
