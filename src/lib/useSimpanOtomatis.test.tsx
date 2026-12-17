import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { vi, type Mock } from 'vitest'
import { ToastProvider } from '../layout/Toast'
import { useSimpanOtomatis } from './useSimpanOtomatis'

function Isian({ simpan }: { simpan: (v: { nama: string }) => Promise<void> }) {
  const [v, setV] = useState({ nama: 'A' })
  const s = useSimpanOtomatis({ nilai: v, valid: v.nama !== '', simpan, pulihkan: setV, label: 'Catatan' })
  return (
    <>
      <input aria-label="Nama" value={v.nama} onChange={(e) => setV({ nama: e.target.value })} />
      <p data-testid="status">{s.status}</p>
      <button type="button" onClick={() => void s.simpanSekarang()}>Simpan sekarang</button>
    </>
  )
}
const tampil = (simpan: Mock) => render(<MemoryRouter><ToastProvider><Isian simpan={simpan} /></ToastProvider></MemoryRouter>)
const ketik = (t: string) => fireEvent.change(screen.getByLabelText('Nama'), { target: { value: t } })
const maju = async (ms: number) => { await act(async () => { vi.advanceTimersByTime(ms) }) }
const tutupHalaman = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented }

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('tidak menyimpan saat dibuka; perubahan disimpan otomatis setelah jeda (ketikan beruntun = sekali simpan)', async () => {
  const simpan = vi.fn().mockResolvedValue(undefined)
  tampil(simpan)
  await maju(2000)
  expect(simpan).not.toHaveBeenCalled()
  ketik('AB'); await maju(300); ketik('ABC')
  expect(screen.getByTestId('status')).toHaveTextContent('menunggu')
  expect(tutupHalaman()).toBe(true)
  await maju(800)
  expect(simpan).toHaveBeenCalledTimes(1)
  expect(simpan).toHaveBeenCalledWith({ nama: 'ABC' })
  expect(screen.getByTestId('status')).toHaveTextContent('tersimpan')
  expect(tutupHalaman()).toBe(false)
  expect(screen.getByRole('status')).toHaveTextContent('Catatan tersimpan')
})

test('Urungkan (2 detik) mengembalikan isian dan menyimpan nilai sebelumnya', async () => {
  const simpan = vi.fn().mockResolvedValue(undefined)
  tampil(simpan)
  ketik('AB'); await maju(800)
  fireEvent.click(screen.getByRole('button', { name: 'Urungkan' }))
  expect(screen.getByLabelText('Nama')).toHaveValue('A')
  await maju(800)
  expect(simpan).toHaveBeenLastCalledWith({ nama: 'A' })
  expect(screen.getByRole('status')).toHaveTextContent('Perubahan dibatalkan')
  expect(screen.queryByRole('button', { name: 'Urungkan' })).toBeNull()
})

test('isian tidak sah tidak disimpan tetapi dijaga dari tutup halaman; galat simpan ditampilkan sebagai status galat', async () => {
  const simpan = vi.fn().mockRejectedValueOnce(new Error('Sinyal putus')).mockResolvedValue(undefined)
  tampil(simpan)
  ketik(''); await maju(1000)
  expect(simpan).not.toHaveBeenCalled()
  expect(screen.getByTestId('status')).toHaveTextContent('tidak-valid')
  expect(tutupHalaman()).toBe(true)
  ketik('X'); await maju(800)
  expect(screen.getByTestId('status')).toHaveTextContent('galat')
  expect(tutupHalaman()).toBe(true)
  fireEvent.click(screen.getByText('Simpan sekarang')); await maju(0)
  expect(simpan).toHaveBeenCalledTimes(2)
  expect(screen.getByTestId('status')).toHaveTextContent('tersimpan')
})

test('pindah halaman sebelum jeda habis tetap menyimpan perubahan terakhir', async () => {
  const simpan = vi.fn().mockResolvedValue(undefined)
  const r = tampil(simpan)
  ketik('AB'); await maju(100)
  r.unmount()
  await act(async () => { await Promise.resolve() })
  expect(simpan).toHaveBeenCalledWith({ nama: 'AB' })
})

function janji() { let selesai!: () => void; let gagal!: (e: Error) => void; const p = new Promise<void>((a, b) => { selesai = a; gagal = b }); return { p, selesai, gagal } }

test('review: mengetik kembali ke nilai tersimpan selagi menyimpan → layar & database tetap sama (disimpan ulang)', async () => {
  const j1 = janji()
  const simpan = vi.fn().mockReturnValueOnce(j1.p).mockResolvedValue(undefined)
  tampil(simpan)
  ketik('AB'); await maju(800)
  expect(simpan).toHaveBeenCalledWith({ nama: 'AB' })
  ketik('A'); await maju(100)
  await act(async () => { j1.selesai() })
  await maju(900)
  expect(simpan).toHaveBeenLastCalledWith({ nama: 'A' })
  expect(screen.getByTestId('status')).toHaveTextContent('tersimpan')
  expect(tutupHalaman()).toBe(false)
})

function Bungkus({ ada, simpan }: { ada: boolean; simpan: Mock }) {
  return <MemoryRouter><ToastProvider>{ada && <Isian simpan={simpan} />}</ToastProvider></MemoryRouter>
}

test('review: Urungkan setelah form ditinggalkan tetap mengembalikan nilai di server', async () => {
  const simpan = vi.fn().mockResolvedValue(undefined)
  const r = render(<Bungkus ada simpan={simpan} />)
  ketik('AB'); await maju(800)
  r.rerender(<Bungkus ada={false} simpan={simpan} />)
  fireEvent.click(screen.getByRole('button', { name: 'Urungkan' }))
  await maju(0)
  expect(simpan).toHaveBeenLastCalledWith({ nama: 'A' })
  expect(screen.getByRole('status')).toHaveTextContent('Perubahan dibatalkan')
})

test('review: simpan saat ditinggalkan menunggu simpan yang sedang berjalan (urutan terjaga)', async () => {
  const j1 = janji()
  const simpan = vi.fn().mockReturnValueOnce(j1.p).mockResolvedValue(undefined)
  const r = render(<Bungkus ada simpan={simpan} />)
  ketik('AB'); await maju(800)
  ketik('ABC'); await maju(100)
  r.rerender(<Bungkus ada={false} simpan={simpan} />)
  await maju(0)
  expect(simpan).toHaveBeenCalledTimes(1)
  await act(async () => { j1.selesai() })
  await maju(0)
  expect(simpan).toHaveBeenCalledTimes(2)
  expect(simpan).toHaveBeenLastCalledWith({ nama: 'ABC' })
})

test('review: ditinggalkan saat galat tetap dicoba simpan; gagal lagi → toast belum tersimpan', async () => {
  const simpan = vi.fn().mockRejectedValue(new Error('Sinyal putus'))
  const r = render(<Bungkus ada simpan={simpan} />)
  ketik('X'); await maju(800)
  expect(screen.getByTestId('status')).toHaveTextContent('galat')
  r.rerender(<Bungkus ada={false} simpan={simpan} />)
  await maju(0)
  expect(simpan).toHaveBeenCalledTimes(2)
  expect(screen.getByRole('status')).toHaveTextContent('Catatan belum tersimpan: Sinyal putus')
})
