// Saklar "Intip pekerjaan peran lain": menu peran lain ikut tampil (lihat saja). Disimpan per perangkat.
import { useSyncExternalStore } from 'react'

const KUNCI = 'rs-intip'
const pendengar = new Set<() => void>()

export function bacaIntip(): boolean {
  try { return localStorage.getItem(KUNCI) === '1' } catch { return false }
}

export function pasangIntip(v: boolean) {
  try { localStorage.setItem(KUNCI, v ? '1' : '0') } catch { /* penyimpanan tidak tersedia: tetap berlaku di sesi ini */ }
  pendengar.forEach((f) => f())
}

export function useIntip(): [boolean, (v: boolean) => void] {
  const v = useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f) }, bacaIntip)
  return [v, pasangIntip]
}
