import { describe, expect, test, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SelAngka } from './SelAngka'

const pasang = (o: Partial<Parameters<typeof SelAngka>[0]> = {}) => {
  const onSimpan = vi.fn(async () => true)
  render(<SelAngka nilai="70" label="Ubah volume atap" onSimpan={onSimpan} {...o} />)
  return onSimpan
}

describe('SelAngka', () => {
  test('klik membuka isian berisi nilai; Enter menyimpan teks baru sekali', async () => {
    const onSimpan = pasang()
    await userEvent.click(screen.getByRole('button', { name: 'Ubah volume atap' }))
    const inp = screen.getByRole('textbox', { name: 'Ubah volume atap' })
    expect(inp).toHaveValue('70')
    await userEvent.clear(inp)
    await userEvent.type(inp, '72,5{Enter}')
    expect(onSimpan).toHaveBeenCalledTimes(1)
    expect(onSimpan).toHaveBeenCalledWith('72,5')
  })

  test('Esc membatalkan tanpa menyimpan', async () => {
    const onSimpan = pasang()
    await userEvent.click(screen.getByRole('button', { name: 'Ubah volume atap' }))
    await userEvent.type(screen.getByRole('textbox'), '9{Escape}')
    expect(onSimpan).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Ubah volume atap' })).toHaveTextContent('70')
  })

  test('teks tidak terbaca tidak disimpan dan galat tampil', async () => {
    const onSimpan = pasang()
    await userEvent.click(screen.getByRole('button', { name: 'Ubah volume atap' }))
    const inp = screen.getByRole('textbox')
    await userEvent.clear(inp)
    await userEvent.type(inp, 'abc{Enter}')
    expect(onSimpan).not.toHaveBeenCalled()
    expect(screen.getByText('Angka tidak terbaca, perubahan dibatalkan')).toBeInTheDocument()
  })

  test('angka negatif tidak disimpan', async () => {
    const onSimpan = pasang()
    await userEvent.click(screen.getByRole('button', { name: 'Ubah volume atap' }))
    const inp = screen.getByRole('textbox')
    await userEvent.clear(inp)
    await userEvent.type(inp, '-3{Enter}')
    expect(onSimpan).not.toHaveBeenCalled()
  })

  test('keluar isian tanpa mengubah tidak menyimpan', async () => {
    const onSimpan = pasang()
    await userEvent.click(screen.getByRole('button', { name: 'Ubah volume atap' }))
    await userEvent.tab()
    expect(onSimpan).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Ubah volume atap' })).toBeInTheDocument()
  })

  test('mode rupiah menerima titik ribuan', async () => {
    const onSimpan = pasang({ nilai: '750.000', mode: 'rupiah', label: 'Ubah harga papan nama' })
    await userEvent.click(screen.getByRole('button', { name: 'Ubah harga papan nama' }))
    const inp = screen.getByRole('textbox')
    await userEvent.clear(inp)
    await userEvent.type(inp, '1.500.000{Enter}')
    expect(onSimpan).toHaveBeenCalledWith('1.500.000')
  })

  test('nonaktif tampil sebagai teks biasa', () => {
    pasang({ nonaktif: true })
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('70')).toBeInTheDocument()
  })

  test('gagal simpan: isian tetap terbuka dengan ketikan', async () => {
    const onSimpan = vi.fn(async () => false)
    render(<SelAngka nilai="70" label="Ubah volume atap" onSimpan={onSimpan} />)
    await userEvent.click(screen.getByRole('button', { name: 'Ubah volume atap' }))
    const inp = screen.getByRole('textbox')
    await userEvent.clear(inp)
    await userEvent.type(inp, '80{Enter}')
    expect(await screen.findByRole('textbox')).toHaveValue('80')
  })
})

test('angka ribuan bertitik dibuka tanpa titik ribuan: tidak terbaca sebagai desimal', async () => {
  const onSimpan = vi.fn().mockResolvedValue(true)
  render(<SelAngka nilai="1.250,5" label="Ubah volume Besi" onSimpan={onSimpan} />)
  await userEvent.click(screen.getByRole('button', { name: 'Ubah volume Besi' }))
  const isian = screen.getByRole('textbox', { name: 'Ubah volume Besi' })
  expect(isian).toHaveValue('1250,5')
  await userEvent.type(isian, '{Enter}')
  expect(onSimpan).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Ubah volume Besi' }))
  const lagi = screen.getByRole('textbox', { name: 'Ubah volume Besi' })
  await userEvent.clear(lagi)
  await userEvent.type(lagi, '1300{Enter}')
  expect(onSimpan).toHaveBeenCalledWith('1300')
})

test('simpan gagal: isian tetap terbuka dan kembali terfokus supaya bisa diperbaiki', async () => {
  const onSimpan = vi.fn().mockResolvedValue(false)
  render(<SelAngka nilai="10" label="Ubah volume Bata" onSimpan={onSimpan} />)
  await userEvent.click(screen.getByRole('button', { name: 'Ubah volume Bata' }))
  const isian = screen.getByRole('textbox', { name: 'Ubah volume Bata' })
  await userEvent.clear(isian)
  await userEvent.type(isian, '12')
  // Peramban sungguhan tidak bisa memfokus isian yang sedang disabled: fokus harus dipanggil setelah aktif lagi
  const fokus = vi.spyOn(HTMLElement.prototype, 'focus')
  const saatFokus: boolean[] = []
  fokus.mockImplementation(function (this: HTMLElement) { saatFokus.push((this as HTMLInputElement).disabled) })
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(isian).toBeEnabled())
  await waitFor(() => expect(saatFokus).toContain(false))
  fokus.mockRestore()
  expect(screen.getByRole('textbox', { name: 'Ubah volume Bata' })).toHaveValue('12')
})
