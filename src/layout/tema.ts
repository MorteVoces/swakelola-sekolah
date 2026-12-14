// Tema: default terang seperti RumpakaSupervisor. Hanya pilihan pengguna (tombol Mode gelap/terang) yang disimpan.
export type Tema = 'light' | 'dark'
const KUNCI = 'rs-tema-pilihan'

export function bacaTema(): Tema {
  const t = localStorage.getItem(KUNCI)
  return t === 'dark' ? 'dark' : 'light'
}

/** Pasang tema di halaman tanpa menyimpannya (dipakai saat aplikasi dibuka). */
export function terapkanTema(t: Tema): void {
  document.documentElement.dataset.theme = t
}

/** Pilihan pengguna: dipasang dan disimpan. */
export function pasangTema(t: Tema): void {
  terapkanTema(t)
  localStorage.setItem(KUNCI, t)
}
