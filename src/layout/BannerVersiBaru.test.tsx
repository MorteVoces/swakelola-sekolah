import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { BannerVersiBaru } from './BannerVersiBaru'

const perbarui = vi.fn()
let perlu = false
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [perlu, vi.fn()], offlineReady: [false, vi.fn()], updateServiceWorker: perbarui }),
}))

test('tanpa versi baru, tidak ada banner', () => {
  perlu = false
  render(<BannerVersiBaru />)
  expect(screen.queryByRole('status')).toBeNull()
})

test('versi baru tersedia: banner muncul dan tombol memasang versi baru lalu memuat ulang', async () => {
  perlu = true
  render(<BannerVersiBaru />)
  expect(screen.getByText('Versi baru aplikasi tersedia.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Perbarui sekarang' }))
  expect(perbarui).toHaveBeenCalledWith(true)
})
