// Formulir Penilaian Kerusakan Bangunan, sama dengan Excel "form-a-analisa-kerusakan" (lembar New FORM KERUSAKAN).
// Bobot, faktor, aturan keselamatan, dan batas kesimpulan adalah ketentuan formulir: tidak bisa diubah dari aplikasi.

export const KELAS_FORM = [
  { label: 'Tidak rusak', faktor: 0 }, { label: 'Sangat ringan', faktor: 0.2 }, { label: 'Ringan', faktor: 0.35 }, { label: 'Sedang', faktor: 0.5 },
  { label: 'Berat', faktor: 0.7 }, { label: 'Sangat berat', faktor: 0.85 }, { label: 'Tidak sesuai / tidak ada', faktor: 1 },
] as const
const N = KELAS_FORM.length

/** Kalimat pilihan komponen estimasi, urut KELAS_FORM. */
export const PILIHAN_PONDASI = [
  'Pondasi diindikasi dalam kondisi baik',
  'Penurunan merata pada seluruh struktur bangunan',
  'Penurunan tidak merata, namun perbedaan penurunan tidak melebihi 1/250 L',
  'Penurunan > 1/250 L sehingga menimbulkan kerusakan struktur atasnya. Tanah disekeliling bangunan naik',
  'Bangunan miring secara kasat mata, Lantai dasar naik/menggelembung',
  'Pondasi patah, bergeser akibat longsor, struktur atas menjadi rusak',
  'Material, dimensi, dan konstruksi pondasi diindikasi tidak sesuai dengan persyaratan teknis (merujuk pada Rencana Teknis apabila ada, Petunjuk Teknis, dan/atau SNI)',
] as const
export const PILIHAN_LISTRIK = [
  'Jaringan listrik dalam kondisi baik',
  'Sebagian kecil komponen dari panel-panel LP rusak, ada sedikit jalur kabel instalasi shortage, sebagian kecil armature rusak ringan, sehingga biaya perbaikan kurang dari 10% dari biaya instalasi baru',
  'Beberapa komponen dari panel-panel LP rusak, sebagian kecil jalur kabel instalasi shortage, sehingga armature rusak ringan, sehingga biaya perbaikan 10-25% dari biaya instalasi baru',
  'Beberapa komponen dari panel-panel LP rusak, sebagian kecil jalur kabel instalasi shortage, sehingga armature rusak berat dan ringan, sehingga biaya perbaikan 25-50% dari biaya instalasi baru',
  'Sebagian besar komponen panel-panel LP rusak, sebagian besar kabel instalasi shortage, sebagian besar armature rusak, sehingga biaya perbaikan 50-65 % dari instalasi baru',
  'Sebagian besar komponen panel-panel LP rusak, sebagian besar kabel instalasi shortage, seluruh armature rusak berat, sehingga biaya perbaikan lebih dari 65 % dari instalasi baru',
  'Material, dimensi, dan konstruksi jaringan listrik diindikasi tidak sesuai dengan persyaratan teknis (merujuk pada Rencana Teknis apabila ada, Petunjuk Teknis, dan/atau SNI)',
] as const
export const PILIHAN_AIR = [
  'Sistem penyediaan air dalam kondisi baik',
  'Kebocoran pipa terbatas ditempat yang terlihat atau mudah dicapai, keran-keran kecil rusak, sehingga biaya perbaikan kurang dari 10% biaya instalasi baru',
  'Bagian-bagian kecil pemipaan bocor, motor pompa terbakar, keran-keran kecil rusak, sehingga biaya perbaikan antara 10-25% dari biaya instalasi baru',
  'Pompa, motor, pipa, dan keran rusak apabila diganti atau diperbaiki memerlukan biaya antara 25-50% dari biaya instalasi baru',
  'Sebagian besar pompa, sebagian besar motor terbakar, pipa utama bocor namun ditempat terbuka, beberapa keran tidak berfungsi, sehingga biaya perbaikan 50-65% dari biaya instalasi baru',
  'Pompa –pompa rusak total, motor terbakar, di banyak tempat terbuka dan tutup pipa-pipa bocor keran-keran tidak berfungsi, sehingga perbaikan instalasi perlu menyeluruh, dengan perkiraan biaya lebih dari 65% dari biaya instalasi baru',
  'Material, dimensi, dan konstruksi sistem penyediaan air diindikasi tidak sesuai dengan persyaratan teknis (merujuk pada Rencana Teknis apabila ada, Petunjuk Teknis, dan/atau SNI)',
] as const

export type Sistem = 'Struktur' | 'Arsitektur' | 'Utilitas'
export type KodeKomponen = 'pondasi' | 'kolom' | 'balok' | 'atap' | 'dinding' | 'plafond' | 'lantai' | 'kusen' | 'pintu' | 'jendela'
  | 'fin_plafond' | 'fin_dinding' | 'fin_kusen' | 'listrik' | 'air' | 'drainase'
export interface DefKomponen {
  kode: KodeKomponen; sistem: Sistem; nama: string; satuan: 'Estimasi' | 'unit' | '%' | 'm1'
  /** Persen terhadap seluruh bangunan; jumlahnya 100. */
  bobot: number
  /** Hanya satuan Estimasi: satu kalimat dipilih, bukan volume. */
  pilihan?: readonly string[]
}
const def = (sistem: Sistem, kode: KodeKomponen, nama: string, satuan: DefKomponen['satuan'], bobot: number, pilihan?: readonly string[]): DefKomponen => ({ kode, sistem, nama, satuan, bobot, pilihan })
export const KOMPONEN_FORM: readonly DefKomponen[] = [
  def('Struktur', 'pondasi', 'Pondasi & Sloof', 'Estimasi', 12, PILIHAN_PONDASI),
  def('Struktur', 'kolom', 'Kolom', 'unit', 10),
  def('Struktur', 'balok', 'Balok', 'unit', 8),
  def('Struktur', 'atap', 'Atap', '%', 7),
  def('Arsitektur', 'dinding', 'Dinding / Partisi', '%', 21.5),
  def('Arsitektur', 'plafond', 'Plafond', '%', 10),
  def('Arsitektur', 'lantai', 'Lantai', '%', 14.5),
  def('Arsitektur', 'kusen', 'Kusen', 'unit', 1),
  def('Arsitektur', 'pintu', 'Pintu', 'unit', 1.5),
  def('Arsitektur', 'jendela', 'Jendela', 'unit', 2),
  def('Arsitektur', 'fin_plafond', 'Finishing Plafond', '%', 3),
  def('Arsitektur', 'fin_dinding', 'Finishing Dinding', '%', 4),
  def('Arsitektur', 'fin_kusen', 'Finishing Kusen & Pintu', '%', 2),
  def('Utilitas', 'listrik', 'Instalasi Listrik', 'Estimasi', 1, PILIHAN_LISTRIK),
  def('Utilitas', 'air', 'Instalasi Air Bersih', 'Estimasi', 1, PILIHAN_AIR),
  def('Utilitas', 'drainase', 'Drainase Limbah', 'm1', 1.5),
]

export interface IsianKomponen {
  /** Indeks kalimat (0–6) untuk komponen estimasi. */
  pilihan?: number
  /** Volume seluruh komponen; untuk satuan % hanya dipakai saat diisi dalam m². */
  volume?: number
  /** Volume (atau persen) per tingkat kerusakan, urut KELAS_FORM. */
  kelas?: number[]
  /** Komponen % yang diisi dalam m²; persennya dihitung. */
  m2?: boolean
}
export type IsianForm = Partial<Record<KodeKomponen, IsianKomponen>>

export type Keselamatan = 'aman' | 'tidak-membahayakan' | 'membahayakan'
export const TEKS_KESELAMATAN: Record<Keselamatan, string> = {
  aman: 'Tidak ada kerusakan', 'tidak-membahayakan': 'Tidak membahayakan keselamatan', membahayakan: 'Membahayakan keselamatan',
}
export type Periksa = 'pas' | 'kosong' | 'volume-kosong' | 'kurang' | 'lebih'
export type Kesimpulan = 'Tidak ada kerusakan' | 'Rusak ringan' | 'Rusak sedang' | 'Rusak berat'

export interface HasilKomponen {
  def: DefKomponen
  isian: IsianKomponen
  periksa: Periksa
  /** Selisih terhadap volume seluruh komponen (selalu positif), dalam satuan isian. */
  selisih: number
  /** Bagian 0–1 tiap tingkat kerusakan terhadap volume seluruh komponen. */
  bagian: number[]
  /** Tingkat kerusakan komponen 0–1. */
  tingkat: number
  /** tingkat × bobot, 0–1 terhadap bangunan. */
  sumbangan: number
  /** Hanya pondasi, kolom, balok, atap, dan dinding; null = tidak dinilai atau belum diisi. */
  keselamatan: Keselamatan | null
}

const E = 1e-9
const jumlah = (x: number[]) => x.reduce((a, b) => a + b, 0)
const rapi = (n: number) => Math.round(n * 1e10) / 1e10

/** Volume pembagi: persen = 100, kecuali diisi dalam m². */
export const totalKomponen = (d: DefKomponen, i: IsianKomponen) => (d.satuan === '%' && !i.m2 ? 100 : i.volume ?? 0)
export const satuanIsian = (d: DefKomponen, i: IsianKomponen) => (d.satuan === '%' && i.m2 ? 'm²' : d.satuan)

function nilaiKeselamatan(d: DefKomponen, i: IsianKomponen, b: number[], total: number): Keselamatan | null {
  if (d.kode === 'pondasi') return i.pilihan === undefined ? null : i.pilihan === 0 ? 'aman' : i.pilihan === 1 || i.pilihan === 6 ? 'tidak-membahayakan' : 'membahayakan'
  if (!['kolom', 'balok', 'atap', 'dinding'].includes(d.kode) || !(total > 0) || jumlah(b) < E) return null
  if (b[0] >= 1 - E) return 'aman'
  const [, , , sedang, berat, sangat] = b
  const min = (x: number, batas: number) => x >= batas - E
  const bahaya = d.kode === 'dinding' ? min(berat, 0.3) || min(sangat, 0.25) || min(berat + sangat, 0.3)
    : min(sedang + berat + sangat, 0.3) || (d.kode === 'atap' ? min(berat + sangat, 0.2) || min(sangat, 0.1)
      : min((berat + sangat) * total, 2) || min(sangat * total, 1))
  return bahaya ? 'membahayakan' : 'tidak-membahayakan'
}

export function hitungKomponen(d: DefKomponen, i: IsianKomponen = {}): HasilKomponen {
  const nol = Array<number>(N).fill(0)
  if (d.pilihan) {
    const ada = i.pilihan !== undefined && i.pilihan >= 0 && i.pilihan < N
    const tingkat = ada ? KELAS_FORM[i.pilihan!].faktor : 0
    return { def: d, isian: i, periksa: ada ? 'pas' : 'kosong', selisih: 0, bagian: nol, tingkat, sumbangan: rapi((tingkat * d.bobot) / 100), keselamatan: nilaiKeselamatan(d, i, nol, 0) }
  }
  const total = totalKomponen(d, i)
  const kelas = nol.map((_, n) => i.kelas?.[n] ?? 0)
  const isi = jumlah(kelas)
  const beda = isi - total
  const toleransi = Math.max(1e-6, total * 1e-6)
  const periksa: Periksa = !(total > 0) ? 'volume-kosong' : isi < E ? 'kosong' : Math.abs(beda) <= toleransi ? 'pas' : beda < 0 ? 'kurang' : 'lebih'
  const bagian = total > 0 ? kelas.map((v) => v / total) : nol
  const tingkat = rapi(jumlah(bagian.map((b, n) => b * KELAS_FORM[n].faktor)))
  return { def: d, isian: i, periksa, selisih: rapi(Math.abs(beda)), bagian, tingkat, sumbangan: rapi((tingkat * d.bobot) / 100), keselamatan: nilaiKeselamatan(d, i, bagian, total) }
}

export interface HasilForm {
  komponen: HasilKomponen[]
  /** Jumlah sumbangan 0–1. */
  total: number
  belum: HasilKomponen[]
  keselamatan: Keselamatan | null
  /** null selama masih ada komponen yang belum pas. */
  kesimpulan: Kesimpulan | null
}

export const kesimpulanDariTotal = (t: number): Kesimpulan => (t < E ? 'Tidak ada kerusakan' : t <= 0.3 + E ? 'Rusak ringan' : t > 0.45 + E ? 'Rusak berat' : 'Rusak sedang')

export function hitungForm(isian: IsianForm): HasilForm {
  const komponen = KOMPONEN_FORM.map((d) => hitungKomponen(d, isian[d.kode]))
  const total = rapi(jumlah(komponen.map((k) => k.sumbangan)))
  const belum = komponen.filter((k) => k.periksa !== 'pas')
  const s = komponen.map((k) => k.keselamatan)
  const keselamatan = s.includes('membahayakan') ? 'membahayakan' : s.includes('tidak-membahayakan') ? 'tidak-membahayakan' : s.includes('aman') ? 'aman' : null
  return { komponen, total, belum, keselamatan, kesimpulan: belum.length ? null : keselamatan === 'membahayakan' ? 'Rusak berat' : kesimpulanDariTotal(total) }
}

export const persen = (x: number, min = 0, maks = 2) => `${(x * 100).toLocaleString('id-ID', { minimumFractionDigits: min, maximumFractionDigits: maks })}%`
const angka = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 })

export function teksPeriksa(k: HasilKomponen): string {
  const s = satuanIsian(k.def, k.isian)
  const beda = s === '%' ? `${angka(k.selisih)}%` : `${angka(k.selisih)} ${s}`
  switch (k.periksa) {
    case 'pas': return 'OK'
    case 'kosong': return k.def.pilihan ? 'Belum dipilih' : 'Belum diisi'
    case 'volume-kosong': return 'Isi volume dulu'
    case 'kurang': return `Kurang ${beda}`
    default: return `Lebih ${beda}`
  }
}

const daftar = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} dan ${x[x.length - 1]}`)

/** Alasan kesimpulan dalam kalimat, untuk layar isian. */
export function alasanKesimpulan(h: HasilForm): string[] {
  if (!h.kesimpulan) return []
  const bahaya = h.komponen.filter((k) => k.keselamatan === 'membahayakan').map((k) => k.def.nama)
  const hasil: string[] = []
  if (bahaya.length) hasil.push(`${daftar(bahaya)} membahayakan keselamatan, sehingga langsung rusak berat.`)
  const batas = { 'Tidak ada kerusakan': 'tidak ada komponen yang rusak', 'Rusak ringan': 'tidak lebih dari 30%', 'Rusak sedang': 'di atas 30% sampai 45%', 'Rusak berat': 'di atas 45%' }[kesimpulanDariTotal(h.total)]
  hasil.push(`Nilai kerusakan ${persen(h.total, 2)}: ${batas}.`)
  const besar = [...h.komponen].filter((k) => k.sumbangan > 0).sort((a, b) => b.sumbangan - a.sumbangan).slice(0, 3)
  if (besar.length) hasil.push(`Penyumbang terbesar: ${daftar(besar.map((k) => `${k.def.nama} ${persen(k.sumbangan, 2)}`))}.`)
  return hasil
}

/** Isian sah menurut rumus tetapi janggal; hanya pengingat, tidak mengubah hasil. */
export function kejanggalan(h: HasilForm): string[] {
  const k = (kode: KodeKomponen) => h.komponen.find((x) => x.def.kode === kode)!
  const hasil: string[] = []
  for (const kode of ['kolom', 'balok', 'atap', 'dinding'] as const) {
    const x = k(kode)
    if (x.keselamatan === 'tidak-membahayakan' && x.bagian[6] >= 0.3 - E) hasil.push(`${x.def.nama} ${persen(x.bagian[6])} tidak sesuai atau tidak ada, tetapi menurut rumus formulir tidak membahayakan keselamatan. Periksa lagi tingkat kerusakannya.`)
  }
  if (k('pondasi').isian.pilihan === 6) hasil.push('Pondasi tidak sesuai persyaratan teknis, tetapi menurut rumus formulir tidak membahayakan keselamatan. Periksa lagi pilihannya.')
  const pasangan: [KodeKomponen[], KodeKomponen][] = [[['plafond'], 'fin_plafond'], [['dinding'], 'fin_dinding'], [['kusen', 'pintu'], 'fin_kusen']]
  for (const [induk, fin] of pasangan) {
    if (induk.every((i) => k(i).bagian[6] >= 1 - E) && k(fin).periksa === 'pas' && k(fin).bagian[6] < 1 - E) {
      hasil.push(`${daftar(induk.map((i) => k(i).def.nama))} seluruhnya tidak ada, tetapi ${k(fin).def.nama.toLowerCase()} masih dinilai ada.`)
    }
  }
  return hasil
}

/** Kekurangan volume dimasukkan ke "Tidak rusak". */
export function sisanyaTidakRusak(d: DefKomponen, i: IsianKomponen = {}): IsianKomponen {
  const h = hitungKomponen(d, i)
  if (h.periksa !== 'kurang' && h.periksa !== 'kosong') return i
  const kelas = Array.from({ length: N }, (_, n) => i.kelas?.[n] ?? 0)
  kelas[0] = Math.round((kelas[0] + h.selisih) * 1e4) / 1e4
  return { ...i, kelas }
}

/** Pindah cara isi persen ↔ m² tanpa mengubah persen kerusakannya. */
export function gantiCaraIsi(i: IsianKomponen, m2: boolean, luas?: number): IsianKomponen {
  const lama = i.m2 ? i.volume ?? 0 : 100
  const baru = m2 ? i.volume ?? luas ?? 0 : 100
  const kelas = lama > 0 && baru > 0 ? i.kelas?.map((v) => Math.round((v / lama) * baru * 1e4) / 1e4) : i.kelas
  return { ...i, m2: m2 || undefined, volume: baru === 100 && !m2 ? i.volume : baru || undefined, kelas }
}

export function validasiForm(isian: IsianForm): string[] {
  const g: string[] = []
  for (const d of KOMPONEN_FORM) {
    const i = isian[d.kode]
    if (i && ((i.volume ?? 0) < 0 || i.kelas?.some((v) => !(v >= 0)))) g.push(`${d.nama}: angka tidak boleh negatif.`)
  }
  return g
}
