import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom'
import { izinkanPindah, usePenjagaKeluar } from '../lib/penjaga-keluar'
import { PenjagaPindah } from './PenjagaPindah'
import { tanya, WadahTanya } from './Tanya'

test('tanya menampilkan kotak konfirmasi aplikasi; Batal, Escape, dan tombol utama menjawabnya', async () => {
  render(<WadahTanya />)
  const jawab: boolean[] = []
  const buka = () => act(async () => { void tanya('Hapus paket ini? Tidak bisa dikembalikan.').then((x) => jawab.push(x)) })
  await buka()
  expect(screen.getByRole('alertdialog', { name: 'Hapus paket ini?' })).toHaveTextContent('Tidak bisa dikembalikan.')
  expect(screen.getByRole('button', { name: 'Batal' })).toHaveFocus()
  await userEvent.click(screen.getByRole('button', { name: 'Hapus' }))
  await buka()
  await userEvent.keyboard('{Escape}')
  await buka()
  await userEvent.click(screen.getByRole('button', { name: 'Batal' }))
  expect(jawab).toEqual([true, false, false])
  expect(screen.queryByRole('alertdialog')).toBeNull()
})

test('tanpa wadah memakai konfirmasi peramban', async () => {
  const c = vi.spyOn(window, 'confirm').mockReturnValue(true)
  expect(await tanya('Lanjut?')).toBe(true)
  expect(c).toHaveBeenCalledWith('Lanjut?')
  c.mockRestore()
})

function Form({ pindah }: { pindah?: boolean }) {
  usePenjagaKeluar(true, { pindah })
  return <><p>Form</p><Link to="/lain">Ke lain</Link><Link to="/form?tab=2">Ganti tab</Link></>
}
const aplikasi = (pindah?: boolean) => {
  const r = createMemoryRouter([
    { path: '/form', element: <><PenjagaPindah /><Form pindah={pindah} /></> },
    { path: '/lain', element: <p>Halaman lain</p> },
  ], { initialEntries: ['/form'] })
  render(<><RouterProvider router={r} /><WadahTanya /></>)
}

test('pindah halaman dengan isian belum disimpan ditanyakan dulu; ganti tab di halaman yang sama tidak', async () => {
  aplikasi()
  await userEvent.click(screen.getByRole('link', { name: 'Ganti tab' }))
  expect(screen.queryByRole('alertdialog')).toBeNull()
  await userEvent.click(screen.getByRole('link', { name: 'Ke lain' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Tetap di sini' }))
  expect(screen.getByText('Form')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Ke lain' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Tinggalkan' }))
  expect(await screen.findByText('Halaman lain')).toBeInTheDocument()
})

test('form yang punya draf sendiri, dan pindah setelah tersimpan, tidak ditahan', async () => {
  aplikasi(false)
  await userEvent.click(screen.getByRole('link', { name: 'Ke lain' }))
  expect(await screen.findByText('Halaman lain')).toBeInTheDocument()
})
test('izinkanPindah melepas penjaga untuk satu perpindahan setelah simpan', async () => {
  aplikasi()
  izinkanPindah()
  await userEvent.click(screen.getByRole('link', { name: 'Ke lain' }))
  expect(await screen.findByText('Halaman lain')).toBeInTheDocument()
})
