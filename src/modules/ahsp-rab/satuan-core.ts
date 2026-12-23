// Daftar satuan yang disiapkan dari awal supaya cukup dipilih (dropdown), per jenis isian. Murni.
export type JenisSatuan = 'upah' | 'bahan' | 'alat' | 'pekerjaan' | 'menu'

export const DAFTAR_SATUAN: Record<JenisSatuan, readonly string[]> = {
  upah: ['OH', 'hari', 'jam', 'minggu', 'bulan', 'ls'],
  bahan: ['kg', 'ton', 'zak', 'm3', 'm2', 'm1', 'bh', 'lbr', 'btg', 'ltr', 'tube', 'kaleng', 'pail', 'roll', 'dus', 'set', 'unit', 'titik', 'ls'],
  alat: ['jam', 'hari', 'minggu', 'bulan', 'unit', 'bh', 'set', 'm3', 'ls'],
  pekerjaan: ['m1', 'm2', 'm3', 'm', 'kg', 'bh', 'unit', 'titik', 'set', 'lbr', 'btg', 'ls'],
  menu: ['Ruang', 'Unit', 'Bangunan', 'Paket', 'Lokasi', 'Ls'],
}

const SEBUTAN: Record<string, string> = { m: 'm1', "m'": 'm1', "m1'": 'm1', 'm¹': 'm1', 'm²': 'm2', 'm³': 'm3', buah: 'bh', lembar: 'lbr', batang: 'btg', liter: 'ltr', sak: 'zak' }
const satuanBaku = (s: string) => { const t = s.trim().toLowerCase(); return SEBUTAN[t] ?? t }
/** Satuan yang sama walau ditulis berbeda, mis. buah = bh dan m = m1 = m'. */
export const samaSatuan = (a: string, b: string) => satuanBaku(a) === satuanBaku(b)

/** Satuan dalam daftar jenis itu (abaikan huruf besar-kecil dan sebutan lain), atau null. */
export function satuanDaftar(jenis: JenisSatuan, v: string): string | null {
  const t = v.trim().toLowerCase()
  if (!t) return null
  const daftar = DAFTAR_SATUAN[jenis]
  return daftar.find((s) => s.toLowerCase() === t) ?? daftar.find((s) => samaSatuan(s, t)) ?? null
}
