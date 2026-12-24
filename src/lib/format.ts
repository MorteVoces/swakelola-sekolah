const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** 392426700 → "Rp 392.426.700,00" */
export function formatRupiah(n: number): string {
  const bulat = Math.round(n)
  const teks = Math.abs(bulat).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${bulat < 0 ? '-' : ''}Rp ${teks},00`
}

/** Rupiah di dalam tabel berkepala "(Rp)": 72500 → "72.500,00"; kosong → "—". */
export function angkaRupiah(n: number | bigint | null | undefined): string {
  return n === null || n === undefined ? '—' : formatRupiah(Number(n)).replace(/Rp\s?/, '')
}

/** Satuan seperti di dokumen: "m2" → "m²", "m1" atau "m'" → "m¹". Yang disimpan tetap teks aslinya. */
export function satuanTampil(s: string): string {
  return s.replace(/\bm(2|3|1|')(?![\w'])/gi, (_, n: string) => `m${n === '2' ? '²' : n === '3' ? '³' : '¹'}`)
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

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
/** "30 Nov 2026": untuk kolom tanggal yang sempit di HP. */
export function formatTanggalPendek(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d} ${BULAN_PENDEK[m - 1]} ${y}`
}
