// Daftar satuan yang disiapkan dari awal supaya cukup dipilih (dropdown), per jenis isian. Murni.
export type JenisSatuan = 'upah' | 'bahan' | 'alat' | 'pekerjaan' | 'menu'

export const DAFTAR_SATUAN: Record<JenisSatuan, readonly string[]> = {
  upah: ['OH', 'hari', 'jam', 'minggu', 'bulan', 'ls'],
  bahan: ['kg', 'ton', 'zak', 'm3', 'm2', 'm1', 'm', 'bh', 'lbr', 'btg', 'ltr', 'kaleng', 'pail', 'roll', 'dus', 'set', 'unit', 'titik', 'ls'],
  alat: ['jam', 'hari', 'minggu', 'bulan', 'unit', 'bh', 'set', 'm3', 'ls'],
  pekerjaan: ['m1', 'm2', 'm3', 'm', 'kg', 'bh', 'unit', 'titik', 'set', 'lbr', 'btg', 'ls'],
  menu: ['Ruang', 'Unit', 'Bangunan', 'Paket', 'Lokasi', 'Ls'],
}

/** Satuan dalam daftar jenis itu (abaikan huruf besar-kecil), atau null. */
export function satuanDaftar(jenis: JenisSatuan, v: string): string | null {
  const t = v.trim().toLowerCase()
  return t ? DAFTAR_SATUAN[jenis].find((s) => s.toLowerCase() === t) ?? null : null
}
