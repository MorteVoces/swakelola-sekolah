import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { PilihBaris } from './PilihBaris'

const ubah = vi.fn()
const hapus = vi.fn()
const tekanTombol = vi.fn()
const NAMA: Record<string, string> = { a: 'Pasir', b: 'Semen', c: 'Bata' }

function Contoh() {
  const [cari, setCari] = useState('')
  const urut = Object.keys(NAMA).filter((k) => NAMA[k].toLowerCase().includes(cari))
  return (
    <>
      <input aria-label="Cari" value={cari} onChange={(e) => setCari(e.target.value)} />
      <PilihBaris urut={urut} sebutan="item" label={(id) => NAMA[id]}
        aksi={(id) => [{ label: 'Ubah', jalankan: () => ubah(id) }, { label: 'Pindah', anak: [{ label: 'Agregat', jalankan: () => ubah(`${id}>agregat`) }] }, { label: 'Hapus', mati: 'Masih dipakai' }]}
        aksiBanyak={(ids) => [{ label: 'Hapus', bahaya: true, jalankan: () => hapus(ids) }]}
        salin={{ kepala: ['Nama'], baris: (id) => [NAMA[id]] }}>
        {(t) => (<>
          {t.tombol()}
          <table><thead><tr>{t.kepala}<th>Nama</th></tr></thead><tbody>
            {urut.map((id) => <tr key={id} {...t.baris(id)} aria-label={NAMA[id]}>{t.kotak(id)}<td>{NAMA[id]}</td><td><input aria-label={`Harga ${NAMA[id]}`} /><button type="button" onClick={tekanTombol}>Buka {NAMA[id]}</button></td></tr>)}
          </tbody></table>
        </>)}
      </PilihBaris>
    </>
  )
}
const baris = (n: string) => screen.getByRole('row', { name: n })
const kotak = (n: string) => screen.getByRole('checkbox', { name: `Pilih ${n}` })
const klik = (n: string, o = {}) => fireEvent.click(within(baris(n)).getByText(n), o)
beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.useRealTimers())

test('klik kanan membuka menu baris itu; pilihan lanjutan bisa dibuka dan dijalankan', async () => {
  render(<Contoh />)
  fireEvent.contextMenu(within(baris('Semen')).getByText('Semen'), { clientX: 40, clientY: 50 })
  const menu = screen.getByRole('menu', { name: 'Menu Semen' })
  expect(menu).toHaveStyle({ left: '40px', top: '50px' })
  expect(within(menu).getByRole('menuitem', { name: /Hapus/ })).toBeDisabled()
  expect(within(menu).getByText('Masih dipakai')).toBeInTheDocument()
  await userEvent.click(within(menu).getByRole('menuitem', { name: 'Pindah' }))
  await userEvent.click(screen.getByRole('menuitem', { name: 'Agregat' }))
  expect(ubah).toHaveBeenCalledWith('b>agregat')
  expect(screen.queryByRole('menu')).toBeNull()
})

test('klik kanan di kotak isian tetap milik browser', () => {
  render(<Contoh />)
  expect(fireEvent.contextMenu(screen.getByLabelText('Harga Semen'))).toBe(true)
  expect(screen.queryByRole('menu')).toBeNull()
})

test('tombol Pilih banyak menampilkan kotak centang; dimatikan mengosongkan pilihan', async () => {
  render(<Contoh />)
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
  const tombol = screen.getByRole('switch', { name: 'Pilih banyak' })
  await userEvent.click(tombol)
  await userEvent.click(kotak('Pasir'))
  expect(baris('Pasir')).toHaveClass('is-pilih')
  expect(screen.getByText('1 dipilih')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Pilih semua item' }))
  expect(screen.getByText('3 dipilih')).toBeInTheDocument()
  await userEvent.click(tombol)
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
  expect(screen.queryByRole('toolbar')).toBeNull()
  await userEvent.click(tombol)
  expect(kotak('Pasir')).not.toBeChecked()
})

test('Ctrl + klik menyalakan mode pilih, Shift + klik memilih rentang, Esc membatalkan', () => {
  render(<Contoh />)
  klik('Pasir', { ctrlKey: true })
  expect(kotak('Pasir')).toBeChecked()
  klik('Bata', { shiftKey: true })
  expect(screen.getByText('3 dipilih')).toBeInTheDocument()
  klik('Semen', { ctrlKey: true })
  expect(screen.getByText('2 dipilih')).toBeInTheDocument()
  fireEvent.keyDown(document.body, { key: 'Escape' })
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
})

test('Ctrl + klik di tombol baris memilih barisnya, bukan menekan tombolnya; klik biasa tetap menekan', () => {
  render(<Contoh />)
  fireEvent.click(screen.getByRole('button', { name: 'Buka Semen' }), { ctrlKey: true })
  expect(kotak('Semen')).toBeChecked()
  expect(tekanTombol).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Buka Semen' }))
  expect(tekanTombol).toHaveBeenCalledTimes(1)
})

test('klik kanan di baris terpilih berlaku untuk semuanya; di baris lain hanya baris itu', async () => {
  render(<Contoh />)
  klik('Pasir', { ctrlKey: true })
  klik('Bata', { ctrlKey: true })
  fireEvent.contextMenu(within(baris('Semen')).getByText('Semen'))
  expect(screen.getByRole('menu', { name: 'Menu Semen' })).toBeInTheDocument()
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
  expect(kotak('Bata')).toBeChecked()
  fireEvent.contextMenu(within(baris('Bata')).getByText('Bata'))
  await userEvent.click(within(screen.getByRole('menu', { name: 'Menu 2 item' })).getByRole('menuitem', { name: 'Hapus' }))
  expect(hapus).toHaveBeenCalledWith(['a', 'c'])
})

test('baris yang tersaring keluar tidak ikut diproses', async () => {
  render(<Contoh />)
  klik('Pasir', { ctrlKey: true })
  klik('Semen', { ctrlKey: true })
  await userEvent.type(screen.getByLabelText('Cari'), 'sem')
  await userEvent.click(within(screen.getByRole('toolbar')).getByRole('button', { name: 'Hapus' }))
  expect(hapus).toHaveBeenCalledWith(['b'])
})

test('HP: tekan lama mulai memilih, ketukan berikutnya menambah; geser membatalkan', () => {
  vi.useFakeTimers()
  render(<Contoh />)
  const sel = (n: string) => within(baris(n)).getByText(n)
  // jsdom tidak punya PointerEvent: jenis penunjuknya ditempel sendiri
  const sentuh = (n: string, jenis: 'pointerDown' | 'pointerMove', x = 0) => {
    const e = new MouseEvent(jenis.toLowerCase(), { bubbles: true, clientX: x })
    Object.defineProperty(e, 'pointerType', { value: 'touch' })
    act(() => { sel(n).dispatchEvent(e) })
  }
  sentuh('Bata', 'pointerDown'); sentuh('Bata', 'pointerMove', 40)
  act(() => { vi.advanceTimersByTime(600) })
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
  sentuh('Pasir', 'pointerDown')
  act(() => { vi.advanceTimersByTime(600) })
  fireEvent.pointerUp(sel('Pasir')); fireEvent.click(sel('Pasir'))
  expect(kotak('Pasir')).toBeChecked()
  sentuh('Semen', 'pointerDown'); fireEvent.pointerUp(sel('Semen')); fireEvent.click(sel('Semen'))
  expect(screen.getByText('2 dipilih')).toBeInTheDocument()
})

test('Salin menaruh isi terpilih di papan klip', async () => {
  const u = userEvent.setup()
  render(<Contoh />)
  klik('Pasir', { ctrlKey: true })
  klik('Bata', { ctrlKey: true })
  await u.click(within(screen.getByRole('toolbar')).getByRole('button', { name: 'Salin' }))
  expect(await navigator.clipboard.readText()).toBe('Nama\nPasir\nBata')
})

test('dua tabel di satu halaman: memilih di satu tabel membatalkan pilihan di tabel lain', () => {
  render(<><section aria-label="satu"><Contoh /></section><section aria-label="dua"><Contoh /></section></>)
  const klikDi = (s: string) => fireEvent.click(within(within(screen.getByRole('region', { name: s })).getByRole('row', { name: 'Semen' })).getByText('Semen'), { ctrlKey: true })
  klikDi('satu')
  klikDi('dua')
  expect(screen.getAllByRole('toolbar')).toHaveLength(1)
  expect(within(screen.getByRole('region', { name: 'satu' })).queryByRole('checkbox')).toBeNull()
  expect(within(screen.getByRole('region', { name: 'dua' })).getByRole('checkbox', { name: 'Pilih Semen' })).toBeChecked()
})
