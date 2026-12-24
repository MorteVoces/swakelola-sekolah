// Rekap bahan masuk dan alat yang dipakai dalam satu periode (logika murni).
export interface BarisBahan { nama: string; satuan: string; volume: number; hari: number }
export interface BarisAlat { nama: string; terbanyak: number; hari: number }

const kunci = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
const bulat = (n: number) => Math.round(n * 1e4) / 1e4

/** Jumlah per nama + satuan (huruf besar/kecil dan spasi diabaikan), urut nama. */
export function rekapBahan(baris: { nama: string; satuan: string; volume: number; tanggal: string }[]): BarisBahan[] {
  const per = new Map<string, BarisBahan & { tgl: Set<string> }>()
  for (const b of baris) {
    const k = `${kunci(b.nama)}|${kunci(b.satuan)}`
    const x = per.get(k) ?? { nama: b.nama.trim(), satuan: b.satuan.trim(), volume: 0, hari: 0, tgl: new Set<string>() }
    x.volume = bulat(x.volume + b.volume)
    x.tgl.add(b.tanggal)
    per.set(k, x)
  }
  return [...per.values()].map(({ tgl, ...x }) => ({ ...x, hari: tgl.size })).sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
}

/** Alat: jumlah terbanyak dalam satu hari dan banyaknya hari dipakai (jumlah antarhari tidak dijumlahkan). */
export function rekapAlat(baris: { nama: string; jumlah: number; tanggal: string }[]): BarisAlat[] {
  const per = new Map<string, { nama: string; tgl: Map<string, number> }>()
  for (const b of baris) {
    const x = per.get(kunci(b.nama)) ?? { nama: b.nama.trim(), tgl: new Map<string, number>() }
    x.tgl.set(b.tanggal, (x.tgl.get(b.tanggal) ?? 0) + b.jumlah)
    per.set(kunci(b.nama), x)
  }
  return [...per.values()].map((x) => ({ nama: x.nama, terbanyak: Math.max(...x.tgl.values()), hari: x.tgl.size })).sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
}
