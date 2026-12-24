// Logika murni MC 0%: selisih volume hasil ukur di lapangan terhadap volume RAB.
import { bacaAngka } from '../../lib/angka-ketik'

/** Hasil ukur − volume RAB (4 desimal); null bila isian kosong atau tidak terbaca. */
export function selisihMc0(volumeRab: number, isian: string): number | null {
  const v = bacaAngka(isian).nilai
  return v === null ? null : Math.round((v - volumeRab) * 1e4) / 1e4
}

/** Isian yang perlu dilihat: berbeda dari RAB atau tidak terbaca. */
export const bedaMc0 = (volumeRab: number, isian: string) => selisihMc0(volumeRab, isian) !== 0

export function ringkasMc0(baris: { volumeRab: number; isian: string }[]) {
  const r = { bertambah: 0, berkurang: 0, sama: 0, salah: 0 }
  for (const b of baris) {
    const s = selisihMc0(b.volumeRab, b.isian)
    r[s === null ? 'salah' : s > 0 ? 'bertambah' : s < 0 ? 'berkurang' : 'sama']++
  }
  return r
}
