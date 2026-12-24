// Kertas cetak (A4/F4, potret/lanskap) dan "muat 1 halaman" ala RumpakaSupervisor. Ukuran dalam mm.
export type KodeKertas = 'a4p' | 'a4l' | 'f4p' | 'f4l'
export type UkuranKertas = 'a4' | 'f4'
/** auto = ikut arah asli dokumen. */
export type ArahKertas = 'auto' | 'p' | 'l'

/** Margin sama dengan @page di styles/cetak.css. */
export const KERTAS: Record<KodeKertas, { w: number; h: number; margin: number; label: string }> = {
  a4p: { w: 210, h: 297, margin: 15, label: 'A4 potret' },
  a4l: { w: 297, h: 210, margin: 12, label: 'A4 lanskap' },
  f4p: { w: 215, h: 330, margin: 15, label: 'F4 potret' },
  f4l: { w: 330, h: 215, margin: 12, label: 'F4 lanskap' },
}
export const KODE_KERTAS = Object.keys(KERTAS) as KodeKertas[]
export const PX_PER_MM = 96 / 25.4

export function kodeKertas(orientasi: 'portrait' | 'landscape', ukuran: UkuranKertas = 'a4', arah: ArahKertas = 'auto'): KodeKertas {
  return `${ukuran}${arah === 'auto' ? (orientasi === 'landscape' ? 'l' : 'p') : arah}`
}

/**
 * Pengecil lembar yang lebih sedikit dari jumlah halaman bulat (mis. tanda tangan terdorong sendirian ke halaman berikutnya).
 * Lebih dari 30% (satu halaman) atau 12% (berhalaman-halaman) dibiarkan supaya tulisan tetap terbaca.
 */
export function skalaMuat(tinggi: number, tersedia: number): number {
  if (!(tersedia > 0) || tinggi <= tersedia + 2) return 1
  const target = Math.ceil(tinggi / tersedia - 0.002) - 1
  if (target < 1 || tinggi > target * tersedia * (target === 1 ? 1.3 : 1.12)) return 1
  return Math.floor(((target * tersedia) / tinggi) * (target === 1 ? 0.98 : 0.95) * 1000) / 1000
}

/**
 * Pengecil yang sudah dicoba: grafik dan foto ikut melebar saat lembar dikecilkan, jadi tingginya diukur ulang lewat `ukur(skala)`.
 * Mengembalikan 1 (tidak dikecilkan) bila tetap tidak hemat satu halaman.
 */
export function cariMuat(ukur: (skala: number) => number, tersedia: number): number {
  const tinggi = ukur(1)
  let z = skalaMuat(tinggi, tersedia)
  if (z === 1) return 1
  const target = Math.ceil(tinggi / tersedia - 0.002) - 1
  for (; z >= 0.65; z = Math.round((z - 0.03) * 1000) / 1000) if (ukur(z) * z <= target * tersedia * (target === 1 ? 0.985 : 0.955)) return z
  return 1
}

/** Teks aman untuk `content` CSS. */
export const teksCss = (t: string) => `"${t.replace(/[\r\n]+/g, ' ').slice(0, 110).replace(/[\\"<]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}"`

/** Kaki halaman: keterangan di kiri, nomor halaman cetak di kanan (halaman "polos" seperti sampul tidak diberi kaki). */
export function cssKakiHalaman(keterangan: string): string {
  const huruf = 'font-family: Arial, Helvetica, sans-serif; font-size: 8pt;'
  return KODE_KERTAS.map((k) => `@page ${k} { @bottom-left { content: ${teksCss(keterangan)}; ${huruf} } @bottom-right { content: "Hal. " counter(page) " dari " counter(pages); ${huruf} } }`).join('\n')
}
