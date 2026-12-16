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
