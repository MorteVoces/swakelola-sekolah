// Backup data volume (segmen Jml × P × L × T × Koef, ala RumpakaSupervisor) dan tabel CCO per item RAB.
import { bacaAngka } from '../../lib/angka-ketik'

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

export type StatusUkur = 'sesuai' | 'beda' | 'belum'
export const LABEL_STATUS_UKUR: Record<StatusUkur, string> = { sesuai: 'Sesuai', beda: 'Beda', belum: 'Belum' }

/** Item yang belum punya segmen = belum diukur (volumenya masih memakai kontrak). */
export function statusUkur(kontrak: number, segmen: Segmen[]): StatusUkur {
  if (!segmen.length) return 'belum'
  return deviasiBackup(kontrak, volumeBackup(kontrak, segmen).volume) === 0 ? 'sesuai' : 'beda'
}

/** Ukuran RAB sebagai awal ukuran lapangan: segmen backup volume RAB, atau satu segmen sebesar volume kontrak. */
export function segmenDariRab(rencana: (Segmen & { label: string })[], kontrak: number): (Segmen & { label: string })[] {
  const s = rencana.filter((x) => volumeSegmen(x) !== 0).map(({ label, qty, p, l, t, koef }) => ({ label, qty, p, l, t, koef }))
  return s.length ? s : [{ label: 'Volume kontrak', qty: kontrak, p: null, l: null, t: null, koef: null }]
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

/**
 * Koefisien besi = berat nominal baja tulangan beton (kg per meter), tabel ukuran di SNI 2052
 * (BjTP polos dan BjTS ulir); sama dengan 0,006165 × diameter² (berat jenis baja 7.850 kg/m³).
 */
export const KOEFISIEN_BESI: { nama: string; koef: number }[] = [
  { nama: 'Ø6', koef: 0.222 },
  { nama: 'Ø8', koef: 0.395 },
  { nama: 'Ø10 / D10', koef: 0.617 },
  { nama: 'Ø12', koef: 0.888 },
  { nama: 'D13', koef: 1.042 },
  { nama: 'Ø14', koef: 1.208 },
  { nama: 'Ø16 / D16', koef: 1.578 },
  { nama: 'Ø19 / D19', koef: 2.226 },
  { nama: 'Ø22 / D22', koef: 2.984 },
  { nama: 'Ø25 / D25', koef: 3.853 },
  { nama: 'D29', koef: 5.185 },
  { nama: 'Ø32 / D32', koef: 6.313 },
]

/** Petunjuk isian Perhitungan menurut satuan item: teks abu-abu di sel dan contoh angkanya. */
export function petunjukHitung(satuan: string): { isi: string; contoh: string } {
  const s = satuan.trim().toLowerCase().replace(/\s+/g, '').replace('³', '3').replace('²', '2').replace(/[¹'’]/, '1').replace(/\.$/, '')
  if (!s) return { isi: 'Contoh: 6,97 × 8,12', contoh: '6,97 × 8,12' }
  if (s === 'm3') return { isi: 'Panjang × lebar × tinggi', contoh: '4 × 0,2 × 0,3' }
  if (s === 'm2') return { isi: 'Panjang × lebar', contoh: '6,97 × 8,12' }
  if (/^(m1?|meter)$/.test(s)) return { isi: 'Panjang', contoh: '6,97 + 8,12' }
  if (s === 'kg') return { isi: 'Panjang besi (m)', contoh: '12 × 4,5, lalu pilih ukuran besinya' }
  if (/^(ls|lumpsum|paket)$/.test(s)) return { isi: 'Contoh: 1', contoh: '1' }
  if (/^(oh|oj)$/.test(s)) return s === 'oh' ? { isi: 'Orang × hari', contoh: '3 × 6' } : { isi: 'Orang × jam', contoh: '3 × 8' }
  return { isi: 'Jumlah', contoh: '2 × 6' }
}

/** Satu baris Perhitungan yang diketik. koef null = hitungan biasa; teks = hitungan besi (rumus = panjang total m, hasil kg). */
export interface BarisHitung { nama: string; rumus: string; koef: string | null }

export const BARIS_KOSONG: BarisHitung = { nama: 'B1', rumus: '', koef: null }

/** Nama untuk baris baru: melanjutkan nama terakhir (L1 → L2, P2 → P3); tanpa angka di belakang memakai B1, B2, …; tidak pernah kembar. */
export function namaBerikut(baris: BarisHitung[]): string {
  const dipakai = new Set(baris.map((b) => b.nama.trim().toLowerCase()))
  const m = /^(.*?)(\d{1,4})$/.exec(baris.at(-1)?.nama.trim() ?? '')
  const awalan = m ? m[1] : 'B'
  let n = m ? Number(m[2]) + 1 : 1
  while (dipakai.has(`${awalan}${n}`.toLowerCase())) n++
  return `${awalan}${n}`
}

/** Nama perlu dibaca bila barisnya lebih dari satu atau namanya diganti; satu baris bernama bawaan cukup rumusnya. */
export const perluNama = (baris: BarisHitung[]) => baris.length > 1 || (!!baris[0] && baris[0].nama !== BARIS_KOSONG.nama)
export const barisTerisi = (b: BarisHitung) => !!b.rumus.trim() || !!b.koef?.trim()

/** Koefisien yang diketik; harus lebih dari 0. */
function bacaKoef(teks: string): number | null {
  const n = bacaAngka(teks).nilai
  return n !== null && n > 0 ? n : null
}

export interface HasilBaris { nilai: number | null; galatRumus?: string; galatKoef?: string }

/** Hasil satu baris; kosong = null tanpa galat. */
export function hitungBaris(b: BarisHitung): HasilBaris {
  const h = hitungRumus(b.rumus)
  const galatRumus = h.salah ? 'Rumus tidak terbaca' : undefined
  if (b.koef === null) return { nilai: h.nilai, galatRumus }
  if (!barisTerisi(b)) return { nilai: null }
  const koef = bacaKoef(b.koef)
  const galatKoef = koef !== null ? undefined : b.koef.trim() ? 'Koefisien harus angka lebih dari 0' : 'Pilih besi atau isi koefisiennya'
  const galatPanjang = galatRumus ?? (h.nilai === null ? 'Isi panjang besi dalam meter' : undefined)
  if (h.nilai === null || koef === null) return { nilai: null, galatRumus: galatPanjang, galatKoef }
  return { nilai: empat(h.nilai * koef) }
}

/** Baris yang terisi jadi segmen yang disimpan: qty = hasil rumus, koef = koefisien besi. Baris bergalat dilewati. */
export function segmenDariBaris(baris: BarisHitung[]): (Segmen & { label: string; rumus: string })[] {
  return baris.flatMap((b) => {
    const qty = hitungBaris(b).nilai === null ? null : hitungRumus(b.rumus).nilai
    if (qty === null) return []
    return [{ label: b.nama.trim(), rumus: b.rumus.trim(), qty, p: null, l: null, t: null, koef: b.koef === null ? null : bacaKoef(b.koef) }]
  })
}

/** Total semua baris satu item; belum ada isian = null. Satu baris bergalat membuat totalnya belum berlaku. */
export function hitungSemuaBaris(baris: BarisHitung[]): { nilai: number | null; salah: boolean } {
  if (baris.some((b) => { const h = hitungBaris(b); return h.galatRumus || h.galatKoef })) return { nilai: null, salah: true }
  const segmen = segmenDariBaris(baris)
  return { nilai: segmen.length ? volumeBackup(0, segmen).volume : null, salah: false }
}

/** Segmen tersimpan jadi baris perhitungan (tanpa nama = B1, B2, … menurut urutan); segmen lama (Jml × P × L × T × Koef) jadi satu rumus per segmen. */
export function barisDariSegmen(segmen: (Segmen & { label?: string; rumus?: string | null })[]): BarisHitung[] {
  return segmen.map((x, n) => ({ nama: x.label?.trim() || `B${n + 1}`, ...(x.rumus?.trim()
    ? { rumus: x.rumus.trim(), koef: ada(x.koef) ? angkaId(x.koef) : null }
    : { rumus: [x.qty, x.p, x.l, x.t, x.koef].filter(ada).map(angkaId).join(' × '), koef: null }) }),
  ).filter(barisTerisi)
}

/**
 * Baris perhitungan satu item RAB. Volume yang datang dari impor atau tempelan Excel belum punya perhitungan;
 * angkanya dipakai sebagai baris pertama supaya semua volume terbaca dan diubah di backup volume.
 */
export function barisRencana(segmen: Parameters<typeof barisDariSegmen>[0], volume: number): BarisHitung[] {
  const baris = barisDariSegmen(segmen)
  if (baris.length === 1 && baris[0].rumus === '0' && baris[0].koef === null) return []
  return baris.length || !volume ? baris : [{ ...BARIS_KOSONG, rumus: angkaId(volume) }]
}

/** Segmen yang disimpan; dikosongkan = 0, karena database membiarkan volume lama bila tidak ada segmen. */
export function segmenRencana(baris: BarisHitung[]) {
  const s = segmenDariBaris(baris)
  return s.length ? s : segmenDariBaris([{ ...BARIS_KOSONG, rumus: '0' }])
}

/** Teks satu baris untuk dibaca dan dicetak: "(12 × 4,5 + 3) m × 0,617 kg/m". */
export function teksBaris(b: BarisHitung): string {
  if (b.koef === null) return b.rumus
  return `${/[+\-−–:/÷]/.test(b.rumus) ? `(${b.rumus.replace(/^=\s*/, '')})` : b.rumus} m × ${b.koef} kg/m`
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
