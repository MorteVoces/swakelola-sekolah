// Logika murni pilih banyak baris: centang, rentang Shift + klik, hapus berurutan, dan teks untuk ditempel ke Excel.

/** Balik pilihan satu baris. */
export function balik(pilih: ReadonlySet<string>, id: string): Set<string> {
  const s = new Set(pilih)
  if (!s.delete(id)) s.add(id)
  return s
}

/** Tambahkan semua baris dari `dari` sampai `ke` menurut urutan tampil; `dari` yang sudah tidak tampil dianggap tidak ada. */
export function pilihRentang(urut: readonly string[], pilih: ReadonlySet<string>, dari: string | null, ke: string): Set<string> {
  const b = urut.indexOf(ke)
  if (b < 0) return new Set(pilih)
  const a = dari === null ? -1 : urut.indexOf(dari)
  const [x, y] = a < 0 ? [b, b] : a < b ? [a, b] : [b, a]
  return new Set([...pilih, ...urut.slice(x, y + 1)])
}

export type SelSalin = string | number | bigint | null | undefined

/** Satu sel tempelan: angka berkoma desimal tanpa titik ribuan; teks yang akan dibaca Excel sebagai rumus didahului spasi. */
function selExcel(v: SelSalin): string {
  if (v === null || v === undefined) return ''
  if (typeof v !== 'string') return String(v).replace('.', ',')
  const t = v.replace(/\s+/g, ' ').trim()
  if (/^[=+\-@]/.test(t) && !/^-?\d+(,\d+)?$/.test(t)) return ` ${t}`
  return t.startsWith('"') ? `"${t.replace(/"/g, '""')}"` : t
}
export const teksTempel = (baris: readonly (readonly SelSalin[])[]) => baris.map((b) => b.map(selExcel).join('\t')).join('\n')

/** Kerjakan satu per satu; yang gagal dicatat dan sisanya tetap dilanjutkan. */
export async function satuPerSatu<T>(xs: readonly T[], kerja: (x: T) => Promise<unknown>): Promise<{ berhasil: T[]; gagal: { x: T; pesan: string }[] }> {
  const berhasil: T[] = []
  const gagal: { x: T; pesan: string }[] = []
  for (const x of xs) {
    try { await kerja(x); berhasil.push(x) } catch (e) { gagal.push({ x, pesan: e instanceof Error ? e.message : 'Gagal' }) }
  }
  return { berhasil, gagal }
}

/** "3 transaksi dihapus, 1 gagal: alasan". */
export function ringkasHasil(h: { berhasil: readonly unknown[]; gagal: readonly { pesan: string }[] }, sebutan: string, hasil = 'dihapus'): string {
  const ok = h.berhasil.length ? `${h.berhasil.length} ${sebutan} ${hasil}` : ''
  const gagal = h.gagal.length ? `${h.gagal.length} ${ok ? '' : `${sebutan} `}gagal: ${[...new Set(h.gagal.map((g) => g.pesan))].join('; ')}` : ''
  return [ok, gagal].filter(Boolean).join(', ')
}
