// Backup data volume (segmen Jml × P × L × T × Koef, ala RumpakaSupervisor) dan tabel CCO per item RAB.
export interface Segmen { qty: number | null; p: number | null; l: number | null; t: number | null; koef: number | null }

const ada = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v)
const empat = (n: number) => Math.round(n * 1e4) / 1e4

/** Isian kosong dihitung 1; segmen tanpa Jml/P/L/T sama sekali = 0. */
export function volumeSegmen(s: Segmen): number {
  if (![s.qty, s.p, s.l, s.t].some(ada)) return 0
  return [s.qty, s.p, s.l, s.t, s.koef].reduce<number>((h, v) => h * (ada(v) ? v : 1), 1)
}

/** Volume hasil backup: jumlah segmen; bila belum ada segmen, volume kontrak/RAB dipakai. */
export function volumeBackup(kontrak: number, segmen: Segmen[]): { volume: number; dariSegmen: boolean } {
  if (!segmen.length) return { volume: kontrak, dariSegmen: false }
  return { volume: empat(segmen.reduce((s, x) => s + volumeSegmen(x), 0)), dariSegmen: true }
}

export const deviasiBackup = (kontrak: number, backup: number) => empat(backup - kontrak)

/**
 * Perhitungan volume seperti di Excel: angka, + − × : (juga x * /), kurung, boleh diawali "=".
 * Koma = desimal (titik di angka berkoma = ribuan, "1.234,5"); angka tanpa koma memakai titik sebagai desimal.
 * Hasil dibulatkan 4 desimal; kosong = belum dihitung; tak terbaca, bagi nol, atau negatif = salah.
 */
export function hitungRumus(teks: string): { nilai: number | null; salah: boolean } {
  const s = teks.trim().replace(/^=/, '').trim()
  if (!s) return { nilai: null, salah: false }
  const token = s.match(/\d[\d.,]*|[+\-−–×x*:/÷()]|\S/gi) ?? []
  let i = 0
  const lihat = () => token[i]
  const salah = { nilai: null, salah: true }
  const angka = (t: string): number | null => {
    const n = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
    return /^\d+(\.\d+)?$/.test(n) ? Number(n) : null
  }
  // ekspresi = suku (('+'|'-') suku)* ; suku = faktor (('×'|':') faktor)* ; faktor = angka | '(' ekspresi ')' | '-' faktor
  function faktor(): number | null {
    const t = lihat()
    if (t === undefined) return null
    if (t === '(') { i++; const v = ekspresi(); if (lihat() !== ')') return null; i++; return v }
    if (t === '-' || t === '−' || t === '–') { i++; const v = faktor(); return v === null ? null : -v }
    const n = angka(t)
    if (n === null) return null
    i++
    return n
  }
  function suku(): number | null {
    let v = faktor()
    while (v !== null && lihat() !== undefined && /^[×x*:/÷]$/i.test(lihat()!)) {
      const op = lihat()!; i++
      const b = faktor()
      if (b === null) return null
      if (/^[:/÷]$/.test(op)) { if (b === 0) return null; v /= b } else v *= b
    }
    return v
  }
  function ekspresi(): number | null {
    let v = suku()
    while (v !== null && lihat() !== undefined && /^[+\-−–]$/.test(lihat()!)) {
      const op = lihat()!; i++
      const b = suku()
      if (b === null) return null
      v = op === '+' ? v + b : v - b
    }
    return v
  }
  const v = ekspresi()
  if (v === null || i !== token.length || !Number.isFinite(v) || v < 0) return salah
  return { nilai: empat(v), salah: false }
}

const angkaId = (n: number) => String(n).replace('.', ',')

/** Rumus untuk ditampilkan: rumus tersimpan, atau segmen lama (Jml × P × L × T × Koef) dikalikan dan dijumlah. */
export function rumusDariSegmen(segmen: (Segmen & { rumus?: string | null })[]): string {
  const tersimpan = segmen.find((x) => x.rumus?.trim())?.rumus
  if (tersimpan) return tersimpan.trim()
  return segmen
    .map((x) => [x.qty, x.p, x.l, x.t, x.koef].filter(ada).map(angkaId).join(' × '))
    .filter(Boolean)
    .join(' + ')
}

export type StatusCco = 'tetap' | 'tambah' | 'kurang' | 'dihapus' | 'baru'
export const LABEL_STATUS_CCO: Record<StatusCco, string> = { tetap: 'Tetap', tambah: 'Tambah', kurang: 'Kurang', dihapus: 'Dihapus', baru: 'Baru' }

export function statusCco(b: { baru: boolean; kontrak: number; cco: number }): StatusCco {
  if (b.baru) return 'baru'
  if (Math.abs(b.cco - b.kontrak) < 1e-9) return 'tetap'
  if (b.cco === 0) return 'dihapus'
  return b.cco > b.kontrak ? 'tambah' : 'kurang'
}

/**
 * Nilai kontrak vs CCO; perubahan nilai bersih 0 = CCO (nilai tetap), selain itu Addendum.
 * Peringatan bila perubahan kumulatif terhadap kontrak awal (`asli`, sebelum CCO apa pun) lebih dari 10%.
 */
export function ringkasCcoTabel(baris: { baru: boolean; kontrak: number; cco: number; harga: number; asli?: number }[]) {
  let nilaiKontrak = 0, nilaiCco = 0, tambah = 0, kurang = 0, nilaiAsli = 0
  for (const b of baris) {
    nilaiAsli += b.baru ? 0 : Math.round((b.asli ?? b.kontrak) * b.harga)
    const awal = b.baru ? 0 : Math.round(b.kontrak * b.harga)
    const akhir = Math.round(b.cco * b.harga)
    nilaiKontrak += awal
    nilaiCco += akhir
    if (akhir > awal) tambah += akhir - awal
    else kurang += awal - akhir
  }
  const bersih = tambah - kurang
  const persen = nilaiKontrak ? Math.round((bersih / nilaiKontrak) * 10000) / 100 : 0
  const persenKumulatif = nilaiAsli ? Math.round(((nilaiCco - nilaiAsli) / nilaiAsli) * 10000) / 100 : persen
  return { nilaiKontrak, nilaiCco, tambah, kurang, bersih, persen, persenKumulatif, jenis: bersih === 0 ? 'cco' as const : 'addendum' as const, lebih10: Math.abs(persenKumulatif) > 10 }
}
