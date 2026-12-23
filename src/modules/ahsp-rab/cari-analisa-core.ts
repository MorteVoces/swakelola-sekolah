// Pencarian analisa (murni): dari kata yang diketik, atau saran dari uraian pekerjaan.
import type { AhspLengkap } from './api-pustaka'

/** Analisa yang cocok dengan teks: semua kata harus ada di kode atau uraian. */
export function cocokAhsp(ahsp: AhspLengkap[], teks: string, maks = 8): AhspLengkap[] {
  const kata = teks.toLowerCase().split(/\s+/).filter(Boolean)
  if (!kata.length || teks.trim().length < 2) return []
  return ahsp.filter((a) => { const s = `${a.kode} ${a.uraian}`.toLowerCase(); return kata.every((k) => s.includes(k)) }).slice(0, maks)
}

/** Saran analisa dari uraian bebas: urut menurut banyaknya kata yang cocok (minimal 2 kata, atau 1 bila uraian sekata). */
export function saranDariUraian(ahsp: AhspLengkap[], uraian: string, maks = 8): AhspLengkap[] {
  const kata = [...new Set(uraian.toLowerCase().split(/[^a-z0-9.]+/).filter((k) => k.length >= 3))]
  if (!kata.length) return []
  const ambang = Math.min(2, kata.length)
  return ahsp.map((a) => { const s = `${a.kode} ${a.uraian}`.toLowerCase(); return { a, n: kata.filter((k) => s.includes(k)).length } })
    .filter((x) => x.n >= ambang).sort((x, y) => y.n - x.n).slice(0, maks).map((x) => x.a)
}
