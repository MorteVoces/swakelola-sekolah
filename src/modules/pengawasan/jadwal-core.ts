// Inti kurva S rencana ala Rumpaka: bobot item dibagi ke minggu-minggu kerjanya (boleh tidak berurutan,
// boleh porsi berbeda), usulan jadwal otomatis dari RAB, dan aturan klik minggu / isi persen.
import type { KategoriMenu } from '../../lib/db-types'
import { KELOMPOK_LAIN } from '../ahsp-rab/kelompok-core'
import type { JadwalBaru } from './api-pengawasan'

export interface JadwalBentuk {
  minggu_mulai: number
  minggu_selesai: number
  minggu?: number[] | null
  porsi?: (number | string)[] | null
}

/** Pecahan bobot per minggu (jumlah 1). Tanpa `minggu`: rata dari minggu_mulai sampai minggu_selesai. */
export function porsiMingguan(j: JadwalBentuk): Map<number, number> {
  const hasil = new Map<number, number>()
  const minggu = j.minggu?.length ? j.minggu : Array.from({ length: Math.max(0, j.minggu_selesai - j.minggu_mulai + 1) }, (_, i) => j.minggu_mulai + i)
  if (!minggu.length) return hasil
  const angka = j.porsi && j.porsi.length === minggu.length ? j.porsi.map(Number) : null
  const total = angka ? angka.reduce((s, x) => s + (Number.isFinite(x) && x > 0 ? x : 0), 0) : 0
  minggu.forEach((m, i) => {
    const f = angka && total > 0 ? (Number.isFinite(angka[i]) && angka[i] > 0 ? angka[i] : 0) / total : 1 / minggu.length
    hasil.set(m, (hasil.get(m) ?? 0) + f)
  })
  return hasil
}

/** Bentuk baris jadwal_item dari isian jadwal (mulai/selesai = min/max minggu). */
export const dariBaru = (j: JadwalBaru) => ({
  rab_item_id: j.rab_item_id, minggu_mulai: Math.min(...j.minggu), minggu_selesai: Math.max(...j.minggu), minggu: j.minggu, porsi: j.porsi,
})

/** Kebalikan: baris jadwal_item → isian (minggu selalu terisi). */
export const keBaru = (j: JadwalBentuk & { rab_item_id: string }): JadwalBaru => ({
  rab_item_id: j.rab_item_id,
  minggu: j.minggu?.length ? [...j.minggu] : Array.from({ length: j.minggu_selesai - j.minggu_mulai + 1 }, (_, i) => j.minggu_mulai + i),
  porsi: j.porsi?.length ? j.porsi.map(Number) : null,
})

/** Urutan kerja lapangan untuk usulan otomatis (bukan urutan pencocokan uraian). */
const URUT_KERJA = [
  'Pekerjaan persiapan', 'Pekerjaan bongkaran', 'Pekerjaan tanah', 'Pekerjaan pondasi', 'Pekerjaan beton', 'Pekerjaan dinding',
  'Pekerjaan atap', 'Pekerjaan plafon', 'Pekerjaan kusen, pintu & jendela', 'Pekerjaan lantai', 'Pekerjaan sanitasi',
  'Pekerjaan listrik', 'Pekerjaan pengecatan', 'Pekerjaan perabot',
]
const posisi = (k: string) => { const i = URUT_KERJA.indexOf(k); return i < 0 || k === KELOMPOK_LAIN ? URUT_KERJA.length : i }
const rentang = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

/**
 * Usulan jadwal dari RAB: persiapan minggu 1, mebeler dua minggu terakhir, Management sepanjang pekerjaan, sisanya berurutan sesuai urutan kerja
 * dengan lama sebanding bobotnya di minggu 2..akhir.
 */
export function usulanJadwal(
  item: { id: string; menuUrutan: number; urutan: number; kelompok: string; kategori: KategoriMenu; bobot: number }[],
  nMinggu: number,
): JadwalBaru[] {
  const n = Math.max(1, Math.floor(nMinggu))
  if (n < 3) return item.map((i) => ({ rab_item_id: i.id, minggu: rentang(1, n), porsi: null }))
  const persiapan = (i: (typeof item)[number]) => i.kategori !== 'management' && i.kelompok === 'Pekerjaan persiapan'
  const perabot = (i: (typeof item)[number]) => !persiapan(i) && i.kategori === 'perabot'
  const management = (i: (typeof item)[number]) => i.kategori === 'management'
  const adaPerabot = item.some(perabot)
  const akhir = Math.max(2, n - (adaPerabot ? 2 : 0))
  const lebar = akhir - 1
  const sisa = item.filter((i) => !persiapan(i) && !perabot(i) && !management(i))
    .sort((a, b) => posisi(a.kelompok) - posisi(b.kelompok) || a.menuUrutan - b.menuUrutan || a.urutan - b.urutan)
  const berat = (i: (typeof item)[number]) => (sisa.some((x) => x.bobot > 0) ? Math.max(0, i.bobot) : 1)
  const T = sisa.reduce((s, i) => s + berat(i), 0)
  const jepit = (m: number) => Math.min(akhir, Math.max(2, m))
  const hasil = new Map<string, JadwalBaru>()
  let kb = 0
  for (const i of sisa) {
    const ka = kb + berat(i)
    const mulai = jepit(2 + Math.floor((kb / T) * lebar + 1e-9))
    const selesai = jepit(Math.max(mulai, 1 + Math.ceil((ka / T) * lebar - 1e-9)))
    hasil.set(i.id, { rab_item_id: i.id, minggu: rentang(mulai, Math.max(mulai, selesai)), porsi: null })
    kb = ka
  }
  return item.map((i) => hasil.get(i.id)
    ?? { rab_item_id: i.id, minggu: management(i) ? rentang(1, n) : persiapan(i) ? [1] : rentang(n - 1, n), porsi: null })
}

export type Pola = 'rata' | 'naik' | 'turun'

/** Porsi persen per minggu menurut pola: rata = null (dibagi sama); naik/turun = bobot 1..n, jumlah tepat 100. */
export function polaPorsi(minggu: number[], pola: Pola): number[] | null {
  const n = minggu.length
  if (pola === 'rata' || n < 2) return null
  const jumlah = (n * (n + 1)) / 2
  const naik = Array.from({ length: n }, (_, i) => Math.round(((i + 1) / jumlah) * 10000) / 100)
  naik[n - 1] = Math.round((100 - naik.slice(0, -1).reduce((s, x) => s + x, 0)) * 100) / 100
  return pola === 'naik' ? naik : [...naik].reverse()
}

/** Pola yang sedang dipakai satu jadwal; 'atur' = persen diisi sendiri. */
export function polaJadwal(j: JadwalBaru): Pola | 'atur' {
  if (!j.porsi?.length) return 'rata'
  const sama = (a: number[] | null) => !!a && a.length === j.porsi!.length && a.every((x, i) => Math.abs(x - Number(j.porsi![i])) < 0.011)
  if (sama(polaPorsi(j.minggu, 'naik'))) return 'naik'
  if (sama(polaPorsi(j.minggu, 'turun'))) return 'turun'
  const rata = 100 / j.minggu.length
  return j.porsi.every((x) => Math.abs(Number(x) - rata) < 0.011) ? 'rata' : 'atur'
}

/** Nyalakan/matikan satu minggu; pola naik/turun dipertahankan, selain itu kembali rata. Null bila minggu terakhir dimatikan. */
export function toggleMinggu(j: JadwalBaru, m: number): JadwalBaru | null {
  const ada = j.minggu.includes(m)
  const minggu = ada ? j.minggu.filter((x) => x !== m) : [...j.minggu, m].sort((a, b) => a - b)
  if (!minggu.length) return null
  const pola = polaJadwal(j)
  return { rab_item_id: j.rab_item_id, minggu, porsi: pola === 'naik' || pola === 'turun' ? polaPorsi(minggu, pola) : null }
}

/** Terapkan persen per minggu (Σ harus 100); minggu 0% dibuang dari jadwal. */
export function terapkanPersen(j: JadwalBaru, persen: Map<number, number>): { jadwal: JadwalBaru } | { galat: string } {
  const isi = [...persen].filter(([, v]) => Number.isFinite(v))
  if (isi.some(([, v]) => v < 0)) return { galat: 'Persen tidak boleh negatif' }
  const total = isi.reduce((s, [, v]) => s + v, 0)
  if (Math.abs(total - 100) > 0.01) return { galat: 'Jumlah persen minggu harus 100%' }
  const pakai = isi.filter(([, v]) => v > 0).sort((a, b) => a[0] - b[0])
  return { jadwal: { rab_item_id: j.rab_item_id, minggu: pakai.map(([m]) => m), porsi: pakai.map(([, v]) => v) } }
}

/**
 * Mode Edit angka: angka di sel = bobot item yang jatuh di minggu itu (persen dari total proyek), sama dengan yang tampil
 * di mode Klik minggu. Jumlah baris harus sama dengan bobot item; selisih pembulatan tampilan (3 desimal per sel)
 * diterima lalu porsinya dinormalkan ke 100%. Nol mematikan minggu itu.
 */
export function terapkanBobot(j: JadwalBaru, bobot: number, nilai: Map<number, number>): { jadwal: JadwalBaru } | { galat: string } {
  const isi = [...nilai].filter(([, v]) => Number.isFinite(v))
  if (isi.some(([, v]) => v < 0)) return { galat: 'Angka tidak boleh negatif' }
  const total = isi.reduce((s, [, v]) => s + v, 0)
  const toleransi = Math.max(0.001, isi.length * 0.0005) + 1e-9
  if (!(bobot > 0) || total <= 0 || Math.abs(total - bobot) > toleransi) {
    return { galat: `Jumlah baris harus sama dengan bobot item (${bobot.toLocaleString('id-ID', { maximumFractionDigits: 3 })}%)` }
  }
  const pakai = isi.filter(([, v]) => v > 0).sort((a, b) => a[0] - b[0])
  const r4 = (x: number) => Math.round(x * 1e4) / 1e4
  const porsi = pakai.map(([, v]) => r4((v / total) * 100))
  porsi[porsi.length - 1] = r4(100 - porsi.slice(0, -1).reduce((s, v) => s + v, 0))
  return { jadwal: { rab_item_id: j.rab_item_id, minggu: pakai.map(([m]) => m), porsi } }
}

export const itemTanpaJadwal = (itemIds: string[], jadwal: { rab_item_id: string }[]): string[] => {
  const ada = new Set(jadwal.map((j) => j.rab_item_id))
  return itemIds.filter((id) => !ada.has(id))
}

/** Item yang jadwalnya berbeda antara jadwal sekarang dan isi revisi (untuk diperiksa Team Leader sebelum menyetujui). */
export function perubahanRevisi(sekarang: JadwalBaru[], usulan: JadwalBaru[]): { rab_item_id: string; lama: JadwalBaru | null; baru: JadwalBaru | null }[] {
  const a = new Map(sekarang.map((j) => [j.rab_item_id, j]))
  const b = new Map(usulan.map((j) => [j.rab_item_id, j]))
  const sama = (x: JadwalBaru, y: JadwalBaru) => JSON.stringify([[...x.minggu].sort((p, q) => p - q), x.porsi?.map(Number) ?? null])
    === JSON.stringify([[...y.minggu].sort((p, q) => p - q), y.porsi?.map(Number) ?? null])
  return [...new Set([...a.keys(), ...b.keys()])].flatMap((id) => {
    const lama = a.get(id) ?? null
    const baru = b.get(id) ?? null
    return lama && baru && sama(lama, baru) ? [] : [{ rab_item_id: id, lama, baru }]
  })
}

/** Sidik jadwal yang tidak bergantung urutan (untuk membandingkan versi lokal dan server). */
export const sidikJadwal = (js: JadwalBaru[]) => JSON.stringify([...js]
  .map((j) => [j.rab_item_id, [...j.minggu].sort((a, b) => a - b), j.porsi?.map((x) => Math.round(Number(x) * 1000) / 1000) ?? null] as const)
  .sort((a, b) => a[0].localeCompare(b[0])))
