import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { FormProyekBaru } from './FormProyekBaru'
import type { ProyekInput } from './proyek-core'

const tampil = (onSimpan = vi.fn<(i: ProyekInput) => Promise<void>>().mockResolvedValue()) => {
  const onBatal = vi.fn()
  render(<FormProyekBaru onSimpan={onSimpan} onBatal={onBatal} />)
  return { u: userEvent.setup(), onSimpan, onBatal }
}
async function isi(u: ReturnType<typeof userEvent.setup>) {
  await u.type(screen.getByLabelText(/Nama sekolah/), 'SD Negeri 1 Merdeka')
  await u.type(screen.getByLabelText(/NPSN/), '20311677')
  await u.selectOptions(screen.getByLabelText(/Jenjang/), 'SD')
  await u.type(screen.getByLabelText(/Nama kepala sekolah/), 'Wawan, S.Pd.')
}

test('hanya lima isian wajib, lalu proyek dibuat', async () => {
  const { u, onSimpan } = tampil()
  expect([...screen.getAllByRole('textbox'), ...screen.getAllByRole('combobox')]).toHaveLength(5)
  await isi(u)
  await u.click(screen.getByRole('button', { name: 'Buat proyek' }))
  await waitFor(() => expect(onSimpan).toHaveBeenCalled())
  const i = onSimpan.mock.calls[0][0]
  expect(i).toMatchObject({ nama_sekolah: 'SD Negeri 1 Merdeka', npsn: '20311677', jenjang: 'SD', tahun_anggaran: new Date().getFullYear() })
  expect(i.pejabat.kepala_sekolah.nama).toBe('Wawan, S.Pd.')
})

test('galat tampil di bawah field saat pindah field, tidak selagi mengetik', async () => {
  const { u } = tampil()
  const npsn = screen.getByLabelText(/NPSN/)
  await u.type(npsn, '2051')
  expect(screen.queryByText('NPSN harus 8 digit angka')).toBeNull()
  await u.tab()
  const galat = screen.getByText('NPSN harus 8 digit angka')
  expect(npsn).toHaveAttribute('aria-describedby', galat.id)
  expect(npsn).toHaveAttribute('aria-invalid', 'true')
})

test('isian wajib kosong: semua galat tampil dan tidak disimpan', async () => {
  const { u, onSimpan } = tampil()
  await u.click(screen.getByRole('button', { name: 'Buat proyek' }))
  for (const t of ['Nama sekolah wajib diisi', 'NPSN harus 8 digit angka', 'Pilih jenjang', 'Nama kepala sekolah wajib diisi']) expect(screen.getByText(t, { selector: 'p' })).toBeInTheDocument()
  expect(onSimpan).not.toHaveBeenCalled()
})

test('tombol nonaktif selama menyimpan; galat server tampil', async () => {
  let gagal: (e: Error) => void = () => {}
  const { u } = tampil(vi.fn(() => new Promise<void>((_, t) => { gagal = t })))
  await isi(u)
  await u.click(screen.getByRole('button', { name: 'Buat proyek' }))
  expect(screen.getByRole('button', { name: 'Menyimpan…' })).toBeDisabled()
  gagal(new Error('Koneksi terputus'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Koneksi terputus')
  expect(screen.getByRole('button', { name: 'Buat proyek' })).toBeEnabled()
})

test('gagal simpan karena isian wajib kosong: fokus pindah ke isian pertama yang salah', async () => {
  const { u, onSimpan } = tampil()
  await u.click(screen.getByRole('button', { name: 'Buat proyek' }))
  expect(screen.getByLabelText(/Nama sekolah/)).toHaveFocus()
  expect(onSimpan).not.toHaveBeenCalled()
})
