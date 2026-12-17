import { render } from '@testing-library/react'
import { usePenjagaKeluar } from './penjaga-keluar'

const Form = ({ kotor }: { kotor: boolean }) => { usePenjagaKeluar(kotor); return null }
const tutupHalaman = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented }

test('muat ulang / tutup tab dicegah selama ada form yang belum tersimpan, dari mana pun asalnya', () => {
  const a = render(<Form kotor={false} />)
  const b = render(<Form kotor={false} />)
  expect(tutupHalaman()).toBe(false)
  a.rerender(<Form kotor />)
  b.rerender(<Form kotor />)
  expect(tutupHalaman()).toBe(true)
  a.rerender(<Form kotor={false} />)
  expect(tutupHalaman()).toBe(true)
  b.unmount()
  expect(tutupHalaman()).toBe(false)
})
