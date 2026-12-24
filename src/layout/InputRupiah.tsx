// Isian uang yang tampil sebagai rupiah: "Rp 1.234.567" saat diketik dan "Rp 1.234.567,00" setelah selesai.
// Pengganti langsung <input>: onChange menerima event yang target.value-nya hanya angka (mis. "1234567"), jadi pengurai
// lama tetap jalan.
import { useState, type ChangeEvent, type InputHTMLAttributes } from 'react'

const angka = (t: string) => t.replace(/,\d{0,2}$/, '').replace(/\D/g, '').replace(/^0+(?=\d)/, '')

export function tampilRupiah(t: string | number): string {
  const a = angka(String(t))
  return a ? `Rp ${a.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}` : ''
}

export function InputRupiah({ value, onChange, onFocus, onBlur, className, tanpaRp, ...p }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'type'> & {
  value: string | number
  /** Di dalam tabel yang kepala kolomnya sudah "(Rp)". */
  tanpaRp?: boolean
}) {
  const [fokus, setFokus] = useState(false)
  const teks = tanpaRp ? tampilRupiah(value).replace('Rp ', '') : tampilRupiah(value)
  return (
    <input {...p} type="text" inputMode="numeric" autoComplete="off" className={`${className ?? 'input'} num`} value={teks && !fokus ? `${teks},00` : teks}
      onFocus={(e) => { setFokus(true); onFocus?.(e) }} onBlur={(e) => { setFokus(false); onBlur?.(e) }}
      onChange={(e: ChangeEvent<HTMLInputElement>) => { e.target.value = angka(e.target.value); onChange?.(e) }} />
  )
}
