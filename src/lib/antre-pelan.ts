/** Menjalankan paling banyak `maks` pekerjaan bersamaan; sisanya menunggu giliran. */
export function antrePelan(maks: number) {
  let jalan = 0
  const tunggu: (() => void)[] = []
  return async <T>(kerja: () => Promise<T>): Promise<T> => {
    if (jalan >= maks) await new Promise<void>((lanjut) => tunggu.push(lanjut))
    else jalan++
    // Yang menunggu mewarisi tempat pekerjaan yang selesai, jadi hitungannya tidak berubah
    try { return await kerja() } finally { const b = tunggu.shift(); if (b) b(); else jalan-- }
  }
}
