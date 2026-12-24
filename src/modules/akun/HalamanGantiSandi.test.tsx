import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, type Mock } from 'vitest'
import { supabase } from '../../lib/supabase'
import { HalamanGantiSandi } from './HalamanGantiSandi'

vi.mock('../../lib/supabase', () => ({ supabase: { auth: { signInWithPassword: vi.fn(), updateUser: vi.fn() } } }))
vi.mock('../../auth/useSesi', () => ({ useSesi: () => ({ pengguna: { id: 'u', email: 'a@uji.id' } }) }))
const isi = async (lama: string, baru: string, ulang: string) => {
  render(<HalamanGantiSandi />)
  if (lama) await userEvent.type(screen.getByLabelText('Kata sandi sekarang'), lama)
  if (baru) await userEvent.type(screen.getByLabelText('Kata sandi baru'), baru)
  if (ulang) await userEvent.type(screen.getByLabelText('Ulangi kata sandi baru'), ulang)
  await userEvent.click(screen.getByRole('button', { name: 'Ganti kata sandi' }))
}
beforeEach(() => vi.clearAllMocks())

test('isian salah ditandai di fieldnya dan tidak dikirim', async () => {
  await isi('', 'pendek', 'beda')
  expect(screen.getByText('Isi kata sandi yang sekarang')).toBeInTheDocument()
  expect(screen.getByText('Minimal 8 karakter')).toBeInTheDocument()
  expect(screen.getByText('Belum sama dengan kata sandi baru')).toBeInTheDocument()
  expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled()
})

test('kata sandi lama salah: tidak diganti', async () => {
  ;(supabase.auth.signInWithPassword as Mock).mockResolvedValue({ error: { status: 400 } })
  await isi('salah123', 'baru-sekali', 'baru-sekali')
  expect(await screen.findByText('Kata sandi sekarang salah')).toBeInTheDocument()
  expect(supabase.auth.updateUser).not.toHaveBeenCalled()
})

test('berhasil: kata sandi diganti dan isian dikosongkan', async () => {
  ;(supabase.auth.signInWithPassword as Mock).mockResolvedValue({ error: null })
  ;(supabase.auth.updateUser as Mock).mockResolvedValue({ error: null })
  await isi('lama1234', 'baru-sekali', 'baru-sekali')
  expect(await screen.findByText(/Kata sandi sudah diganti/)).toBeInTheDocument()
  expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'baru-sekali' })
  expect(screen.getByLabelText('Kata sandi baru')).toHaveValue('')
})
