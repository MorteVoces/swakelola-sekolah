// Angka yang diketik orang di form (volume, persen): satu aturan untuk semua halaman.
// Keypad HP sering hanya punya titik, jadi satu titik tanpa koma = desimal; banyak titik = ribuan (parseDesKetik).
import { bulatkan, parseDesKetik, SKALA } from '../modules/ahsp-rab/desimal'

/** nilai null + salah false = kosong; salah true = tidak terbaca. Dibulatkan 4 desimal (numeric(14,4)). */
export function bacaAngka(s: string): { nilai: number | null; salah: boolean } {
  if (!s.trim()) return { nilai: null, salah: false }
  const d = parseDesKetik(s)
  if (d === null) return { nilai: null, salah: true }
  return { nilai: Number(bulatkan(d, 4)) / Number(SKALA), salah: false }
}
