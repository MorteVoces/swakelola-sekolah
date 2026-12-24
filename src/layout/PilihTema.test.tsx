import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PilihTema } from './PilihTema'

beforeEach(() => localStorage.clear())

test('memilih tema langsung memasangnya, menutup jendela, dan pilihannya diingat', async () => {
  const { unmount } = render(<PilihTema />)
  await userEvent.click(screen.getByRole('button', { name: 'Tema: Biru' }))
  expect(screen.getAllByRole('menuitemradio').map((x) => x.textContent)).toEqual(['Biru', 'Everforest', 'Matcha'])
  expect(screen.getByRole('menuitemradio', { name: 'Biru' })).toHaveFocus()
  await userEvent.keyboard('{ArrowDown}{Enter}')
  expect(document.documentElement.dataset.palet).toBe('everforest')
  expect(screen.queryByRole('menu')).toBeNull()
  expect(screen.getByRole('button', { name: 'Tema: Everforest' })).toHaveFocus()
  unmount()
  render(<PilihTema />)
  expect(screen.getByRole('button', { name: 'Tema: Everforest' })).toBeInTheDocument()
})
