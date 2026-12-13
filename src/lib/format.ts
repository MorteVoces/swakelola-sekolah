const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** 392426700 → "Rp 392.426.700" */
export function formatRupiah(n: number): string {
  const bulat = Math.round(n)
  const teks = Math.abs(bulat).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${bulat < 0 ? '-' : ''}Rp ${teks}`
}

/** Membaca rupiah gaya Indonesia: "392.426.700", "Rp 392.426.700,00", "392426700". Selain itu null. */
export function parseRupiah(s: string): number | null {
  const t = s.trim().replace(/^rp\.?\s*/i, '')
  if (!/^\d{1,3}(\.\d{3})*(,00?)?$/.test(t) && !/^\d+(,00?)?$/.test(t)) return null
  const angka = Number(t.replace(/,\d+$/, '').replace(/\./g, ''))
  return Number.isSafeInteger(angka) ? angka : null
}

/** Rupiah saat diketik di kolom yang diformat ulang tiap ketukan ("5.4000" → 54000). Sen ",00" dibuang; kosong → null. */
export function rupiahKetik(s: string): number | null {
  const angka = s.replace(/,\d{0,2}$/, '').replace(/\D/g, '')
  if (!angka) return null
  const n = Number(angka)
  return Number.isSafeInteger(n) ? n : null
}

/** "2026-08-14" → "14 Agustus 2026" */
export function formatTanggal(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d} ${BULAN[m - 1]} ${y}`
}
