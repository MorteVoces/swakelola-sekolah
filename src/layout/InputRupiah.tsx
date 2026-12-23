// Isian uang yang langsung tampil sebagai rupiah ("Rp 1.234.567") saat diketik. Pengganti langsung <input>:
// onChange menerima event yang target.value-nya hanya angka (mis. "1234567"), jadi pengurai lama tetap jalan.
import type { ChangeEvent, InputHTMLAttributes } from 'react'

const angka = (t: string) => t.replace(/\D/g, '').replace(/^0+(?=\d)/, '')

export function tampilRupiah(t: string | number): string {
  const a = angka(String(t))
  return a ? `Rp ${a.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}` : ''
}

export function InputRupiah({ value, onChange, className, ...p }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'type'> & { value: string | number }) {
  return (
    <input {...p} type="text" inputMode="numeric" autoComplete="off" className={`${className ?? 'input'} num`} value={tampilRupiah(value)}
      onChange={(e: ChangeEvent<HTMLInputElement>) => { e.target.value = angka(e.target.value); onChange?.(e) }} />
  )
}
