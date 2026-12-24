// Logika murni rantai PBJ: total penawaran, negosiasi, langkah dokumen, validasi.

export interface PbjPenyedia { id: string; urutan: number; nama: string; alamat: string; estimasi_kirim: string }
export interface PbjHarga { penyedia_id: string; harga: number; harga_nego: number | null }
export interface PbjItem {
  id: string; urutan: number; nama: string; satuan: string; jumlah: number; spesifikasi: string
  sesuai: boolean | null; kondisi_baik: boolean | null; harga: PbjHarga[]
}
export interface Pbj {
  id: string; proyek_id: string; kategori: string; tanggal_perencanaan: string; spesifikasi: string
  waktu_serah: string | null; lokasi_serah: string; alokasi: number; persyaratan: string
  penyedia_terpilih: string | null; tanggal_negosiasi: string | null; biaya_kirim: number
  nomor_pemesanan: string; tanggal_pemesanan: string | null; tanggal_pemeriksaan: string | null; pemeriksa: string
  tanggal_bast: string | null; transaksi_id: string | null
  penyedia: PbjPenyedia[]; item: PbjItem[]
}

export const PERSYARATAN_BAWAAN = 'Perorangan/Badan Usaha memenuhi syarat sebagai berikut:\na. Identitas penyedia\nb. NPWP'

export function pbjKosong(proyekId: string, tanggal: string): Pbj {
  return {
    id: crypto.randomUUID(), proyek_id: proyekId, kategori: '', tanggal_perencanaan: tanggal, spesifikasi: '', waktu_serah: null,
    lokasi_serah: '', alokasi: 0, persyaratan: PERSYARATAN_BAWAAN, penyedia_terpilih: null, tanggal_negosiasi: null, biaya_kirim: 0,
    nomor_pemesanan: '', tanggal_pemesanan: null, tanggal_pemeriksaan: null, pemeriksa: '', tanggal_bast: null, transaksi_id: null,
    penyedia: [], item: [],
  }
}

const hargaDari = (i: PbjItem, penyediaId: string) => i.harga.find((h) => h.penyedia_id === penyediaId)

/** Σ jumlah × harga penyedia itu; null bila ada barang yang belum diberi harga oleh penyedia tersebut. */
export function totalPenawaran(p: Pbj, penyediaId: string): number | null {
  let total = 0
  for (const i of p.item) {
    const h = hargaDari(i, penyediaId)
    if (!h) return null
    total += Math.round(i.jumlah * h.harga)
  }
  return p.item.length ? total : null
}

export function penyediaTermurah(p: Pbj): string | null {
  let terbaik: { id: string; total: number } | null = null
  for (const s of p.penyedia) {
    const t = totalPenawaran(p, s.id)
    if (t !== null && (!terbaik || t < terbaik.total)) terbaik = { id: s.id, total: t }
  }
  return terbaik?.id ?? null
}

/** Harga satuan hasil negosiasi untuk penyedia terpilih (nego bila ada, penawaran bila tidak). */
export function hargaAkhir(i: PbjItem, penyediaId: string): number | null {
  const h = hargaDari(i, penyediaId)
  return h ? (h.harga_nego ?? h.harga) : null
}

export function totalNego(p: Pbj): number | null {
  if (!p.penyedia_terpilih) return null
  let total = p.biaya_kirim
  for (const i of p.item) {
    const h = hargaAkhir(i, p.penyedia_terpilih)
    if (h === null) return null
    total += Math.round(i.jumlah * h)
  }
  return total
}

export type KunciLangkah = 'perencanaan' | 'pembandingan' | 'negosiasi' | 'pemesanan' | 'pemeriksaan' | 'bast' | 'bayar'
export interface Langkah { kunci: KunciLangkah; label: string; selesai: boolean }

export function langkahPbj(p: Pbj): Langkah[] {
  const lengkap = p.penyedia.filter((s) => totalPenawaran(p, s.id) !== null).length
  const diperiksa = p.item.length > 0 && p.item.every((i) => i.sesuai !== null && i.kondisi_baik !== null)
  return [
    { kunci: 'perencanaan', label: 'Dokumen perencanaan', selesai: !!p.kategori.trim() && p.item.length > 0 },
    { kunci: 'pembandingan', label: 'Hasil pembandingan', selesai: lengkap >= 2 },
    { kunci: 'negosiasi', label: 'Negosiasi', selesai: !!p.penyedia_terpilih && !!p.tanggal_negosiasi },
    { kunci: 'pemesanan', label: 'Surat pemesanan', selesai: !!p.tanggal_pemesanan },
    { kunci: 'pemeriksaan', label: 'Surat hasil pemeriksaan', selesai: !!p.tanggal_pemeriksaan && diperiksa },
    { kunci: 'bast', label: 'Berita acara serah terima', selesai: !!p.tanggal_bast },
    { kunci: 'bayar', label: 'Bukti pembayaran', selesai: !!p.transaksi_id },
  ]
}

const URUT_TANGGAL: { kunci: keyof Pbj; label: string }[] = [
  { kunci: 'tanggal_perencanaan', label: 'tanggal perencanaan' },
  { kunci: 'tanggal_negosiasi', label: 'tanggal negosiasi' },
  { kunci: 'tanggal_pemesanan', label: 'tanggal surat pemesanan' },
  { kunci: 'tanggal_pemeriksaan', label: 'tanggal pemeriksaan' },
  { kunci: 'tanggal_bast', label: 'tanggal serah terima' },
]
const awalKapital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function validasiPbj(p: Pbj): string[] {
  const g: string[] = []
  if (!p.kategori.trim()) g.push('Kategori barang/jasa wajib diisi.')
  if (!p.tanggal_perencanaan) g.push('Tanggal perencanaan wajib diisi.')
  if (!p.item.length) g.push('Tambahkan minimal satu barang/jasa.')
  for (const i of p.item) {
    if (!i.nama.trim()) g.push('Nama barang/jasa wajib diisi.')
    if (!(i.jumlah > 0)) g.push(`Jumlah "${i.nama}" harus lebih dari 0.`)
    if (i.harga.some((h) => h.harga < 0 || (h.harga_nego ?? 0) < 0)) g.push(`Harga "${i.nama}" tidak boleh negatif.`)
  }
  if (p.penyedia.some((s) => !s.nama.trim())) g.push('Nama penyedia wajib diisi.')
  const nama = p.penyedia.map((s) => s.nama.trim().toLowerCase())
  if (new Set(nama).size !== nama.length) g.push('Nama penyedia tidak boleh sama.')
  if (p.penyedia_terpilih && !p.penyedia.some((s) => s.id === p.penyedia_terpilih)) g.push('Penyedia terpilih tidak ada di daftar penyedia.')
  // tanggal tiap langkah tidak boleh sebelum langkah terisi mana pun sebelumnya
  for (let k = 1; k < URUT_TANGGAL.length; k++) {
    const t = p[URUT_TANGGAL[k].kunci] as string | null
    if (!t) continue
    for (let j = k - 1; j >= 0; j--) {
      const s = p[URUT_TANGGAL[j].kunci] as string | null
      if (s && t < s) { g.push(`${awalKapital(URUT_TANGGAL[k].label)} tidak boleh sebelum ${URUT_TANGGAL[j].label}.`); break }
    }
  }
  return [...new Set(g)]
}

/** Barang paket yang layak masuk Logistik: lolos pemeriksaan dan belum pernah dicatat dari paket ini (dicocokkan nama + satuan). */
export function barangUntukLogistik(p: Pbj, mutasi: { pbj_id?: string | null; nama: string; satuan: string }[]) {
  const kunci = (x: { nama: string; satuan: string }) => `${x.nama.trim().toLowerCase()}|${x.satuan.trim().toLowerCase()}`
  const ada = new Set(mutasi.filter((m) => m.pbj_id === p.id).map(kunci))
  const layak = p.item.filter((i) => i.nama.trim() && i.satuan.trim() && i.jumlah > 0 && i.sesuai !== false && i.kondisi_baik !== false)
  return { sudah: layak.filter((i) => ada.has(kunci(i))).length, belum: layak.filter((i) => !ada.has(kunci(i))) }
}
