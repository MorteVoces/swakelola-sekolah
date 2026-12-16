/** Angka romawi (I, II, ... ) untuk nomor baris dokumen. */
export function romawi(n: number): string {
  const daftar: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  let sisa = Math.max(0, Math.floor(n))
  let h = ''
  for (const [v, r] of daftar) while (sisa >= v) { h += r; sisa -= v }
  return h
}
