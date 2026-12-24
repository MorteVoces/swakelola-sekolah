// Tema: palet warna (Biru, Everforest, Matcha) dan mode terang/gelap. Default Biru terang.
// Hanya pilihan pengguna yang disimpan, per perangkat. Nilai warnanya di src/styles/tokens.css.
export type Tema = 'light' | 'dark'
const KUNCI = 'rs-tema-pilihan'

export const PALET = [
  { kunci: 'biru', nama: 'Biru' },
  { kunci: 'everforest', nama: 'Everforest' },
  { kunci: 'matcha', nama: 'Matcha' },
] as const
export type Palet = (typeof PALET)[number]['kunci']
const KUNCI_PALET = 'rs-palet-pilihan'

export function bacaTema(): Tema {
  const t = localStorage.getItem(KUNCI)
  return t === 'dark' ? 'dark' : 'light'
}

export function bacaPalet(): Palet {
  const p = localStorage.getItem(KUNCI_PALET)
  return PALET.find((x) => x.kunci === p)?.kunci ?? 'biru'
}

/** Warna bilah peramban di HP mengikuti warna utama tema. */
function samakanWarnaPeramban(): void {
  const warna = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim()
  if (warna) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', warna)
}

/** Pasang tema di halaman tanpa menyimpannya (dipakai saat aplikasi dibuka). */
export function terapkanTema(t: Tema, p: Palet = bacaPalet()): void {
  document.documentElement.dataset.theme = t
  document.documentElement.dataset.palet = p
  samakanWarnaPeramban()
}

/** Pilihan pengguna: dipasang dan disimpan. */
export function pasangTema(t: Tema): void {
  terapkanTema(t)
  localStorage.setItem(KUNCI, t)
}

export function pasangPalet(p: Palet): void {
  terapkanTema(bacaTema(), p)
  localStorage.setItem(KUNCI_PALET, p)
}
