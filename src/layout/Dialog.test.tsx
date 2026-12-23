import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { Dialog } from './Dialog'

// .card memakai backdrop-filter, yang mengurung elemen fixed di dalamnya. Dialog harus keluar dari kartu.
test('dialog yang dibuka dari dalam kartu dirender di body, bukan di dalam kartu', async () => {
  const tutup = vi.fn()
  render(<div className="card" data-testid="kartu"><Dialog judul="Uji" onTutup={tutup}><p>Isi</p></Dialog></div>)
  const dialog = screen.getByRole('dialog', { name: 'Uji' })
  expect(screen.getByTestId('kartu')).not.toContainElement(dialog)
  expect(dialog.parentElement?.parentElement).toBe(document.body)
  expect(screen.getByRole('button', { name: 'Tutup' })).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(tutup).toHaveBeenCalledTimes(1)
})
