// Cashflow Team Leader (murni): perkiraan sisa uang dari catatan yang sudah terjadi dan rencana yang belum.
import type { JenisUang, UangTl } from './uang-tl-core'

export interface RencanaUang {
  id: string; proyek_id: string; tanggal: string; jenis: JenisUang; nominal: number; uraian: string; pihak: string
  dibuat_oleh: string | null; dibuat_pada: string
}

/** Batas baris bulan; rencana sesudahnya tetap ada di daftar rencana. */
export const MAKS_BULAN = 24

/** Rencana yang belum punya catatan uang, yang paling dekat di atas. */
export function rencanaTerbuka(rencana: RencanaUang[], uang: Pick<UangTl, 'rencana_id'>[]): RencanaUang[] {
  const jadi = new Set(uang.map((u) => u.rencana_id))
  return rencana.filter((r) => !jadi.has(r.id)).sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.uraian.localeCompare(b.uraian))
}

/** Tanggal yang sama n bulan kemudian; 31 Januari + 1 bulan = akhir Februari. */
export function tambahBulan(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const akhir = new Date(Date.UTC(y, m - 1 + n + 1, 0))
  return `${akhir.toISOString().slice(0, 8)}${String(Math.min(d, akhir.getUTCDate())).padStart(2, '0')}`
}

export interface BulanCashflow { bulan: string; masuk: number; keluar: number; sisa: number }
export interface Cashflow {
  /** Sisa dari catatan sampai hari ini. */
  sekarang: number
  bulan: BulanCashflow[]
  /** Hari pertama sisa diperkirakan minus, dan kekurangan terbesarnya; null = selalu cukup. */
  kurang: { sejak: string; terbesar: number } | null
  /** Rencana di luar batas bulan yang ditampilkan. */
  sisaRencana: number
}

/** `terbuka` = hasil rencanaTerbuka. Rencana yang lewat tanggal dihitung terjadi hari ini. */
export function hitungCashflow(uang: UangTl[], terbuka: RencanaUang[], hariIni: string): Cashflow {
  const nilai = (x: { jenis: JenisUang; nominal: number }) => (x.jenis === 'masuk' ? x.nominal : -x.nominal)
  const sekarang = uang.filter((u) => u.tanggal <= hariIni).reduce((s, u) => s + nilai(u), 0)
  const datang = [...uang.filter((u) => u.tanggal > hariIni), ...terbuka.map((r) => ({ ...r, tanggal: r.tanggal < hariIni ? hariIni : r.tanggal }))]

  const per = new Map<string, number>()
  for (const x of datang) per.set(x.tanggal, (per.get(x.tanggal) ?? 0) + nilai(x))
  let saldo = sekarang
  let kurang: Cashflow['kurang'] = sekarang < 0 ? { sejak: hariIni, terbesar: -sekarang } : null
  for (const t of [...per.keys()].sort()) {
    saldo += per.get(t)!
    if (saldo < 0) kurang = { sejak: kurang?.sejak ?? t, terbesar: Math.max(kurang?.terbesar ?? 0, -saldo) }
  }

  const awal = hariIni.slice(0, 7)
  const akhir = datang.map((x) => x.tanggal.slice(0, 7)).sort().pop() ?? awal
  const bulan: BulanCashflow[] = []
  let sisa = uang.filter((u) => u.tanggal < awal).reduce((s, u) => s + nilai(u), 0)
  for (let n = 0; n < MAKS_BULAN; n++) {
    const b = tambahBulan(`${awal}-01`, n).slice(0, 7)
    if (n > 2 && b > akhir) break
    const isi = [...uang.filter((u) => u.tanggal <= hariIni), ...datang].filter((x) => x.tanggal.startsWith(b))
    const masuk = isi.filter((x) => x.jenis === 'masuk').reduce((s, x) => s + x.nominal, 0)
    const keluar = isi.filter((x) => x.jenis === 'keluar').reduce((s, x) => s + x.nominal, 0)
    sisa += masuk - keluar
    bulan.push({ bulan: b, masuk, keluar, sisa })
  }
  const terakhir = bulan[bulan.length - 1].bulan
  return { sekarang, bulan, kurang, sisaRencana: datang.filter((x) => x.tanggal.slice(0, 7) > terakhir).length }
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
/** "2027-01" → "Januari 2027" */
export const namaBulan = (b: string) => `${BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`
