import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import type { Pengguna } from '../../lib/db-types'
import { setTimBawaan } from './api'
import { InfoTimBawaan, TimBawaan } from './TimBawaan'

vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 't', kantor_id: 'k' } }) }))
vi.mock('./api', () => ({ setTimBawaan: vi.fn(async () => undefined), useTimBawaan: () => ({ data: { pengawas: 'w', admin: 'x' } }) }))
const orang = [{ id: 'w', nama: 'Budi', aktif: true }, { id: 'r', nama: 'Rani', aktif: true }, { id: 'x', nama: 'Sari', aktif: false }] as Pengguna[]
const tampil = (seret: { id: string } | null = null, pilihan: string | null = null) => render(<QueryClientProvider client={new QueryClient()}><TimBawaan orang={orang} pilihan={pilihan} seret={seret} onSeret={vi.fn()} /></QueryClientProvider>)
beforeEach(() => vi.clearAllMocks())

test('pilih dari daftar, kosongkan, dan peringatan kalau orangnya nonaktif', async () => {
  tampil()
  expect(screen.getByText(/Sari nonaktif, jadi tidak ikut ditugaskan/)).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('Admin bawaan'), 'r')
  expect(setTimBawaan).toHaveBeenLastCalledWith('k', 'admin', 'r')
  await waitFor(() => expect(screen.getByLabelText('Pengawas bawaan')).toBeEnabled())
  await userEvent.selectOptions(screen.getByLabelText('Pengawas bawaan'), '')
  expect(setTimBawaan).toHaveBeenLastCalledWith('k', 'pengawas', null)
})
test('orang diseret atau diketuk ke kotaknya', async () => {
  const { unmount } = tampil({ id: 'r' })
  fireEvent.drop(screen.getByLabelText('Pengawas bawaan').closest('.kotak-tugas')!)
  await waitFor(() => expect(setTimBawaan).toHaveBeenCalledWith('k', 'pengawas', 'r'))
  unmount(); tampil(null, 'r')
  await userEvent.click(screen.getByRole('button', { name: 'Jadikan Rani admin bawaan' }))
  expect(setTimBawaan).toHaveBeenLastCalledWith('k', 'admin', 'r')
})
test('form proyek baru menyebut siapa yang otomatis bertugas', () => {
  render(<InfoTimBawaan orang={orang} />)
  expect(screen.getByRole('note')).toHaveTextContent('Otomatis bertugas di proyek ini: pengawas Budi, admin belum ada.')
})
