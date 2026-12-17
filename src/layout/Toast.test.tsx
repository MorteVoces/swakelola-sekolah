import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { ToastProvider, useToast } from './Toast'

function Pemicu({ durasi, ke }: { durasi?: number; ke?: string }) {
  const toast = useToast()
  const urungkan = vi.fn()
  ;(globalThis as { urungkan?: () => void }).urungkan = urungkan
  return (
    <button type="button" onClick={() => toast.tampilkan({ teks: 'Volume tersimpan', durasi, aksi: ke ? { label: 'Atur jadwal', ke } : { label: 'Urungkan', jalankan: urungkan } })}>picu</button>
  )
}
const tampil = (p: { durasi?: number; ke?: string } = {}) =>
  render(<MemoryRouter><ToastProvider><Pemicu {...p} /></ToastProvider></MemoryRouter>)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('toast Urungkan tampil 2 detik lalu hilang; tombol Urungkan menjalankan aksi dan menutup', () => {
  tampil()
  fireEvent.click(screen.getByText('picu'))
  const wilayah = screen.getByRole('status')
  expect(wilayah).toHaveTextContent('Volume tersimpan')
  act(() => { vi.advanceTimersByTime(1900) })
  expect(screen.getByText('Volume tersimpan')).toBeInTheDocument()
  act(() => { vi.advanceTimersByTime(200) })
  expect(screen.queryByText('Volume tersimpan')).toBeNull()
  fireEvent.click(screen.getByText('picu'))
  fireEvent.click(screen.getByRole('button', { name: 'Urungkan' }))
  expect((globalThis as { urungkan?: () => void }).urungkan).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Volume tersimpan')).toBeNull()
})

test('waktu berhenti saat toast disorot atau difokus (bisa sempat menekan Urungkan)', () => {
  tampil()
  fireEvent.click(screen.getByText('picu'))
  fireEvent.mouseEnter(screen.getByText('Volume tersimpan').closest('[data-toast]')!)
  act(() => { vi.advanceTimersByTime(5000) })
  expect(screen.getByText('Volume tersimpan')).toBeInTheDocument()
  fireEvent.mouseLeave(screen.getByText('Volume tersimpan').closest('[data-toast]')!)
  act(() => { vi.advanceTimersByTime(2100) })
  expect(screen.queryByText('Volume tersimpan')).toBeNull()
})

test('aksi berupa tautan (panduan langkah berikutnya) dan maksimal 3 toast bertumpuk', () => {
  tampil({ ke: '/proyek/p1/jadwal', durasi: 6000 })
  for (let i = 0; i < 4; i++) fireEvent.click(screen.getByText('picu'))
  expect(screen.getAllByText('Volume tersimpan')).toHaveLength(3)
  expect(screen.getAllByRole('link', { name: 'Atur jadwal' })[0]).toHaveAttribute('href', '/proyek/p1/jadwal')
  fireEvent.keyDown(screen.getAllByText('Volume tersimpan')[0].closest('[data-toast]')!, { key: 'Escape' })
  expect(screen.getAllByText('Volume tersimpan')).toHaveLength(2)
})
