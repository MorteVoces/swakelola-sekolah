import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { vi } from 'vitest'
import { GalatMuat } from './GalatMuat'

test('Coba lagi memuat ulang hanya data yang gagal, lalu halaman tampil', async () => {
  const gagal = vi.fn().mockRejectedValueOnce(new Error('putus')).mockResolvedValue('isi RAB')
  const baik = vi.fn().mockResolvedValue('proyek')
  function Halaman() {
    const a = useQuery({ queryKey: ['rab'], queryFn: gagal })
    const b = useQuery({ queryKey: ['proyek'], queryFn: baik })
    if (a.isLoading || b.isLoading) return <p>Memuat</p>
    return a.data ? <p>{a.data}</p> : <GalatMuat teks="RAB tidak bisa dimuat." />
  }
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Halaman /></QueryClientProvider>)
  expect(await screen.findByRole('alert')).toHaveTextContent('RAB tidak bisa dimuat.')
  await userEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))
  expect(await screen.findByText('isi RAB')).toBeInTheDocument()
  expect(baik).toHaveBeenCalledTimes(1)
})
