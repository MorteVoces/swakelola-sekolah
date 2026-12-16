// Hierarki RAB standar: judul (kategori · menu/ruang) → sub-judul (kelompok pekerjaan) → item.
// Kelompok bisa diisi perencana; kosong = ditebak dari uraian.
import { romawi } from '../perencanaan/perencanaan-core'

/** Urutan penting: aturan di atas menang (mis. "Pengecatan kusen" = pengecatan, "baja ringan" bukan ring balok). */
export const JENIS_PEKERJAAN: [string, RegExp][] = [
  ['Pekerjaan persiapan', /persiapan|pembersihan|papan nama|papan informasi|direksi|bowplank|uitzet|mobilisasi|pengukuran/i],
  ['Pekerjaan bongkaran', /bongkar/i],
  ['Pekerjaan pengecatan', /pengecatan|\bcat\b|plamir|meni|pelitur|politur|waterproof/i],
  ['Pekerjaan tanah', /galian|urugan|timbunan|tanah/i],
  ['Pekerjaan pondasi', /pondasi|fondasi|batu kali|aanstamping|lantai kerja/i],
  ['Pekerjaan beton', /beton|sloof|kolom|balok|\bring\b|plat (lantai|beton)|bekisting|pembesian/i],
  ['Pekerjaan dinding', /pasangan|bata|batako|hebel|plester|acian|trasram|dinding/i],
  ['Pekerjaan atap', /atap|genteng|genting|kuda-kuda|\breng\b|usuk|\bnok\b|bubungan|lisplang|talang/i],
  ['Pekerjaan plafon', /plafon|plafond|gypsum|\bgrc\b|list profil|hollow/i],
  ['Pekerjaan kusen, pintu & jendela', /kusen|pintu|jendela|engsel|kunci|kaca|handle|grendel|boven/i],
  ['Pekerjaan lantai', /lantai|keramik|granit|tegel|rabat|plint|ubin/i],
  ['Pekerjaan sanitasi', /closet|kloset|wastafel|kran|pipa|septic|sanitair|floor drain|urinoir|toilet|air bersih|air kotor/i],
  ['Pekerjaan listrik', /listrik|kabel|saklar|stop kontak|lampu|\bmcb\b|panel|instalasi|titik/i],
  ['Pekerjaan perabot', /meja|kursi|lemari|papan tulis|perabot|mebel|\brak\b/i],
]
export const KELOMPOK_LAIN = 'Pekerjaan lain-lain'

export function kelompokOtomatis(uraian: string): string {
  return JENIS_PEKERJAAN.find(([, k]) => k.test(uraian))?.[0] ?? KELOMPOK_LAIN
}

export const kelompokItem = (b: { uraian: string; kelompok?: string | null }) => b.kelompok?.trim() || kelompokOtomatis(b.uraian)

export interface Kelompok<B> { nama: string; nomor: string; baris: B[] }

/** Menu urut `urutan`; kelompok urut kemunculan item pertamanya; item tetap urut `urutan`. */
export function susunHierarki<M extends { id: string; urutan: number }, B extends { menu_id: string; uraian: string; kelompok?: string | null; urutan?: number }>(
  menu: M[], baris: B[],
): { menu: M; kelompok: Kelompok<B>[] }[] {
  return [...menu].sort((a, b) => a.urutan - b.urutan).map((m) => {
    const isi = baris.filter((b) => b.menu_id === m.id).sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0))
    const per = new Map<string, B[]>()
    for (const b of isi) { const k = kelompokItem(b); per.set(k, [...(per.get(k) ?? []), b]) }
    return { menu: m, kelompok: [...per].map(([nama, xs], i) => ({ nama, nomor: romawi(i + 1), baris: xs })) }
  })
}
