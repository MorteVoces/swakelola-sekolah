// Impor workbook RAB tim (format "RAB - RUANGAN - <sekolah>.xlsx"): sheet "Bahan" (daftar harga upah, alat, material
// per kategori), sheet "Analisa Harga" (blok analisa A tenaga, B bahan, C alat, E O&P) dan sheet RAB per ruang.
// Murni (tanpa React/Supabase); file dibaca di excel-io.bacaWorkbook.
import type { JenisSumberDaya, KategoriMenu } from '../../lib/db-types'
import { hargaSatuanAhsp, type Komponen } from './ahsp-core'
import { parseDes, type Des } from './desimal'
import type { AhspImpor, SumberDayaImpor } from './excel-core'
import type { RabImporPintar } from './impor-pintar'

export interface SheetMentah {
  nama: string
  rows: unknown[][]
  /** Teks rumus per sel (hanya dibaca untuk sheet rekap), untuk tahu sheet RAB mana yang dirujuk. */
  rumus?: (string | null)[][]
  tersembunyi?: boolean
}

export interface SheetRab {
  sheet: string
  judul: string
  menu: RabImporPintar['menu'][number]
  item: Omit<RabImporPintar['item'][number], 'menuIndex'>[]
  /** JUMLAH TOTAL di sheet (rupiah) */
  total: bigint
  /** Dirujuk sheet rekap (dicentang otomatis) */
  dirujukRekap: boolean
  tersembunyi?: boolean
}

export interface HasilWorkbook {
  sumberDaya: SumberDayaImpor[]
  ahsp: (AhspImpor & { overhead_persen: number })[]
  sheetRab: SheetRab[]
  peringatan: string[]
  info: { namaSekolah?: string; daerah?: string; tahun?: number }
}

const teks = (v: unknown) => (v === null || v === undefined ? '' : String(v)).replace(/\s+/g, ' ').trim()
const norm = (v: unknown) => teks(v).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const angka = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const rupiah = (n: number) => Math.round(n).toLocaleString('id-ID')
const kalimat = (s: string) => { const t = teks(s).toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1) }
const KATA_KECIL = new Set(['DAN', 'DI', 'KE', 'DARI', 'UNTUK', 'YANG'])
/** Huruf awal kapital; singkatan pendek (UKS, RKB, B2) tetap huruf besar. */
const judulKata = (s: string) => teks(s).split(' ').map((w) => (
  w.length <= 3 && /^[A-Z0-9().]+$/.test(w) && !KATA_KECIL.has(w) && /[A-Z]/.test(w) && w.replace(/[^A-Z]/g, '').length > 1 ? w
    : KATA_KECIL.has(w.toUpperCase()) ? w.toLowerCase()
      : w.toLowerCase().replace(/(^|[(/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
)).join(' ')
const besarSemua = (s: string) => { const h = s.replace(/[^\p{L}]/gu, ''); return h.length > 2 && h === h.toUpperCase() }
const ROMAWI = /^[IVXLC]+\.?$/

function cariSheet(sheets: SheetMentah[], re: RegExp) { return sheets.find((s) => re.test(s.nama.trim())) }

/** TKDN ditulis sebagai pecahan (0,8) atau persen (80). */
function persenTkdn(v: unknown): string | undefined {
  const t = angka(v)
  if (t === null) return undefined
  const p = Math.round((t <= 1 ? t * 100 : t) * 100) / 100
  return p >= 0 && p <= 100 ? String(p) : undefined
}

// ---------- Bahan ----------
interface Sd { nama: string; jenis: JenisSumberDaya; satuan: string; harga: number | null; kategori?: string; kode?: string; tkdn?: string }

function bacaBahan(rows: unknown[][]): Sd[] {
  const hasil: Sd[] = []
  let jenis: JenisSumberDaya | null = null
  let kategori: string | undefined
  let kol = { nama: 1, spek: -1, satuan: -1, harga: 4, tkdn: -1 }
  for (const r of rows) {
    const awal = teks(r[0]).toUpperCase()
    if (/STANDAR HARGA (SATUAN )?UPAH|HARGA UPAH/.test(awal) && !r.slice(1).some((x) => teks(x))) { jenis = 'upah'; kategori = undefined; continue }
    if (/SEWA ALAT|HARGA ALAT/.test(awal)) { jenis = 'alat'; kategori = undefined; continue }
    if (/BAHAN|MATERIAL/.test(awal) && /STANDAR|HARGA/.test(awal)) { jenis = 'bahan'; kategori = undefined; continue }
    if (!jenis) continue
    if (awal === 'NO' || awal === 'NO.') {
      const kepala = r.map((x) => teks(x).toUpperCase())
      const i = (re: RegExp) => kepala.findIndex((x) => re.test(x))
      kol = { nama: Math.max(1, i(/URAIAN|NAMA|BAHAN|KEAHLIAN/)), spek: i(/SPESIFIKASI/), satuan: i(/^SATUAN/), harga: i(/HARGA/), tkdn: i(/^TKDN/) }
      continue
    }
    const nama = teks(r[kol.nama])
    if (!nama) continue
    const harga = kol.harga >= 0 ? angka(r[kol.harga]) : null
    if (harga === null) {
      // Judul kategori: huruf besar semua, tanpa nomor dan harga
      if (!teks(r[0]) && besarSemua(nama)) kategori = kalimat(nama)
      continue
    }
    const spek = kol.spek >= 0 ? teks(r[kol.spek]) : ''
    const tkdn = kol.tkdn >= 0 ? persenTkdn(r[kol.tkdn]) : undefined
    hasil.push({
      nama: spek && !nama.toLowerCase().includes(spek.toLowerCase()) ? `${nama} ${spek}` : nama,
      jenis, satuan: kol.satuan >= 0 ? teks(r[kol.satuan]) : jenis === 'upah' ? 'OH' : '', harga,
      ...(jenis === 'bahan' && kategori ? { kategori } : {}),
      ...(tkdn ? { tkdn } : {}),
    })
  }
  return hasil
}

// ---------- Analisa Harga ----------
interface KomponenMentah { nama: string; kode: string; satuan: string; koef: number; harga: number; jenis: JenisSumberDaya; tkdn?: string }
interface AnalisaMentah { kode: string; uraian: string; satuan: string; op: number; komponen: KomponenMentah[]; g: number | null }

const nilaiLabel = (r: unknown[]) => {
  const i = r.findIndex((x) => teks(x) === ':')
  return teks(i >= 0 ? r.slice(i + 1).find((x) => teks(x)) : r.slice(2).find((x) => teks(x)))
}

function bacaAnalisa(rows: unknown[][]): AnalisaMentah[] {
  const hasil: AnalisaMentah[] = []
  let a: AnalisaMentah | null = null
  let jenis: JenisSumberDaya | null = null
  let kol = { uraian: 2, kode: 9, satuan: 10, koef: 11, harga: 12, jumlah: 13, tkdn: -1 }
  const selesai = () => { if (a) hasil.push(a); a = null; jenis = null }
  for (const r of rows) {
    const label = teks(r[1]).toLowerCase()
    if (label === 'jenis pekerjaan') { selesai(); a = { kode: '', uraian: nilaiLabel(r), satuan: '', op: 0, komponen: [], g: null }; continue }
    if (!a) continue
    if (label === 'satuan') { a.satuan = nilaiLabel(r).replace(/^\d+([.,]\d+)?\s*/, ''); continue }
    if (label === 'kode') { a.kode = nilaiLabel(r); continue }
    if (label === 'no') {
      const kepala = r.map((x) => teks(x).toUpperCase())
      const i = (re: RegExp, cadang: number) => { const j = kepala.findIndex((x) => re.test(x)); return j >= 0 ? j : cadang }
      kol = { uraian: i(/^URAIAN/, 2), kode: i(/^KODE/, 9), satuan: i(/^SATUAN/, 10), koef: i(/KOEF/, 11), harga: i(/HARGA SATUAN/, 12), jumlah: i(/JUMLAH/, 13), tkdn: i(/^NILAI TKDN/, -1) }
      continue
    }
    const huruf = teks(r[1]).toUpperCase()
    if (huruf === 'A') { jenis = 'upah'; continue }
    if (huruf === 'B') { jenis = 'bahan'; continue }
    if (huruf === 'C') { jenis = 'alat'; continue }
    if (huruf === 'D') { jenis = null; continue }
    if (huruf === 'E') {
      const p = angka(r[kol.koef]) ?? 0
      a.op = Math.round((p > 0 && p <= 1 ? p * 100 : p) * 100) / 100
      continue
    }
    if (huruf === 'G') { a.g = angka(r[kol.jumlah]); continue }
    if (!jenis) continue
    const nama = teks(r[kol.uraian])
    const koef = angka(r[kol.koef])
    if (!nama || koef === null) continue
    a.komponen.push({ nama, kode: teks(r[kol.kode]), satuan: teks(r[kol.satuan]), koef, harga: angka(r[kol.harga]) ?? 0, jenis, ...(kol.tkdn >= 0 ? { tkdn: persenTkdn(r[kol.tkdn]) } : {}) })
  }
  selesai()
  return hasil.filter((x) => x.kode)
}

// ---------- Sheet RAB ----------
function kepalaRab(rows: unknown[][]) {
  for (let i = 0; i < rows.length; i++) {
    const k = (rows[i] ?? []).map((x) => teks(x).toUpperCase())
    const j = (re: RegExp) => k.findIndex((x) => re.test(x))
    const kode = j(/^KODE$/), uraian = j(/URAIAN/), volume = j(/^VOL/), jumlah = j(/^JUMLAH/)
    if (kode < 0 || uraian < 0 || volume < 0 || jumlah < 0) continue
    let harga = -1
    for (const r of [rows[i - 1] ?? [], rows[i] ?? []]) { const h = r.findIndex((x) => /HARGA\s*SATUAN/i.test(teks(x))); if (h >= 0) harga = h }
    return { baris: i, no: Math.max(0, j(/^NO\.?$/)), kode, uraian, satuan: j(/^SAT/), volume, harga, jumlah }
  }
  return null
}

const TIDAK_JUDUL = /RENCANA ANGGARAN|REVITALISASI SATUAN|NAMA |TAHUN|KAB|LOKASI|VOLUME RUANG|PERABOT \(RP\)|TERBILANG|KEPALA SEKOLAH|KONSULTAN|PENDIDIKAN ANAK/
const JUDUL = /REHAB|PEMBANGUNAN|RUANG|MEBEL|MEUBEL|TOILET|SANITASI|PENATAAN|PAGAR|KELAS|UKS|ADMIN|PERPUSTAKAAN|LABORATORIUM|GUDANG|KANTIN/

function menuDariJudul(judul: string): SheetRab['menu'] {
  const t = teks(judul).toUpperCase()
  const kategori: KategoriMenu = /REHAB/.test(t) ? 'rehabilitasi' : /MEBEL|MEUBEL|PERABOT/.test(t) ? 'perabot' : /MANA(GE|JE)MEN/.test(t) ? 'management' : /SANITASI/.test(t) ? 'sanitasi' : 'bangun_baru'
  const m = /(\d+)\s*RUANG\s*$/.exec(t)
  const inti = t.replace(/^(REHABILITASI|REHABILITAS|REHAB|PEMBANGUNAN)\s+/, '').replace(/\s*\d+\s*RUANG\s*$/, '').trim()
  return {
    kategori, nama: judulKata(inti || t), jumlah: m ? Number(m[1]) : 1,
    satuan: m || (/RUANG/.test(t) && kategori !== 'perabot') ? 'Ruang' : kategori === 'perabot' ? 'Paket' : kategori === 'management' || kategori === 'sanitasi' ? 'Ls' : 'Unit',
  }
}

interface ItemMentah { kelompok: string; kode: string; uraian: string; satuan: string; volume: number; harga: number; dinolkan: boolean }

function bacaRab(s: SheetMentah) {
  const k = kepalaRab(s.rows)
  if (!k) return null
  const judul = s.rows.slice(Math.max(0, k.baris - 10), k.baris).flatMap((r) => r.map(teks))
    .filter((x) => x.length > 4 && JUDUL.test(x.toUpperCase()) && !TIDAK_JUDUL.test(x.toUpperCase())).at(-1) ?? s.nama
  const info: HasilWorkbook['info'] = {}
  for (const r of s.rows.slice(Math.max(0, k.baris - 10), k.baris)) {
    const l = teks(r[1]).toUpperCase()
    if (/^NAMA (PAUD|SEKOLAH)/.test(l)) info.namaSekolah = nilaiLabel(r)
    if (/^KAB/.test(l)) info.daerah = judulKata(nilaiLabel(r))
    if (/^TAHUN ANGGARAN/.test(l)) { const n = Number(nilaiLabel(r)); if (n > 2000) info.tahun = n }
  }
  const item: ItemMentah[] = []
  let kelompok = ''
  let sub = ''
  let total = 0
  for (let i = k.baris + 1; i < s.rows.length; i++) {
    const r = s.rows[i] ?? []
    const no = teks(r[k.no])
    const uraian = teks(r[k.uraian])
    if (/^(JUMLAH )?TOTAL/i.test(no) || /^(JUMLAH )?TOTAL/i.test(uraian)) { total = angka(r.find((x) => angka(x) !== null)) ?? 0; break }
    if (!uraian) continue
    const volume = angka(r[k.volume])
    if (volume === null) {
      if (ROMAWI.test(no)) { kelompok = kalimat(uraian); sub = '' } else if (!teks(r[k.satuan])) sub = uraian
      continue
    }
    const harga = k.harga >= 0 ? angka(r[k.harga]) ?? 0 : 0
    // Jumlah di Excel 0 padahal volume × harga > 0: baris sengaja dinolkan perencana
    const dinolkan = angka(r[k.jumlah]) === 0 && volume * harga > 0
    item.push({ kelompok: sub ? (kelompok ? `${kelompok} › ${sub}` : sub) : kelompok, kode: teks(r[k.kode]), uraian, satuan: k.satuan >= 0 ? teks(r[k.satuan]) : '',
      volume: dinolkan ? 0 : volume, harga, dinolkan })
  }
  if (!item.some((x) => x.harga > 0)) return null
  return { judul, item, total, info }
}

// ---------- Gabung ----------
/** Huruf kecil dengan tanda baca utuh: 'pipa 1"' bukan awalan dari 'pipa 1/2"'. */
const rapi = (s: string) => teks(s).toLowerCase()

/**
 * Komponen yang namanya kosong ("-") memakai nama analisa dari kodenya. Komponen persen (aksesoris 10%, peralatan 5%)
 * harganya ikut analisanya, jadi bila harganya berbeda-beda namanya ditambah uraian analisa supaya tidak dianggap satu bahan.
 */
function bedakanNama(analisa: AnalisaMentah[]) {
  const uraian = new Map(analisa.map((a) => [a.kode, teks(a.uraian)]))
  const pakai = analisa.flatMap((a) => a.komponen.filter((c) => c.koef !== 0).map((c) => ({ a, c })))
  for (const { c } of pakai) if (!norm(c.nama)) c.nama = uraian.get(c.kode) || c.kode || 'Tanpa nama'
  const ikutAnalisa = (c: KomponenMentah) => c.satuan === '%' || (!c.satuan && /as+es+or/i.test(c.nama))
  const dasar = (c: KomponenMentah) => norm(c.nama.replace(/\d+\s*%/g, ''))
  const harga = new Map<string, Set<number>>()
  for (const { c } of pakai) if (ikutAnalisa(c)) harga.set(dasar(c), (harga.get(dasar(c)) ?? new Set()).add(Math.round(c.harga)))
  for (const { a, c } of pakai) if (ikutAnalisa(c) && harga.get(dasar(c))!.size > 1) c.nama = `${c.nama} - ${teks(a.uraian)}`
}

export function bacaWorkbookTim(sheets: SheetMentah[]): HasilWorkbook | null {
  const sBahan = cariSheet(sheets, /^bahan$/i)
  const sAnalisa = cariSheet(sheets, /^analisa/i)
  if (!sBahan || !sAnalisa) return null
  const peringatan: string[] = []
  const daftar = bacaBahan(sBahan.rows)
  const analisa = bacaAnalisa(sAnalisa.rows)
  bedakanNama(analisa)

  // Satu sumber daya per nama (per jenis); nama tanpa spesifikasi juga dicocokkan.
  const perNama = new Map<string, Sd>()
  const kunci = (jenis: JenisSumberDaya, nama: string) => `${jenis}|${norm(nama)}`
  for (const s of daftar) if (!perNama.has(kunci(s.jenis, s.nama))) perNama.set(kunci(s.jenis, s.nama), s)
  const cari = (c: KomponenMentah) => perNama.get(kunci(c.jenis, c.nama))
    ?? daftar.find((s) => s.jenis === c.jenis && rapi(s.nama).startsWith(`${rapi(c.nama)} `))
  const kodePakai = new Set<string>()
  // Harga per sumber daya: harga yang paling sering dipakai analisa (yang membentuk harga satuan RAB);
  // seri = harga sheet Bahan. Analisa yang memakai harga lain ditandai lewat pengecekan harga satuan per item.
  const hargaAnalisa = new Map<Sd, Map<number, number>>()
  for (const a of analisa) for (const c of a.komponen) {
    if (c.koef === 0) continue
    let s = cari(c)
    if (!s) { s = { nama: c.nama, jenis: c.jenis, satuan: c.satuan || (c.jenis === 'upah' ? 'OH' : 'unit'), harga: null }; daftar.push(s); perNama.set(kunci(c.jenis, c.nama), s) }
    if (!s.kode && c.kode && !kodePakai.has(c.kode)) { s.kode = c.kode; kodePakai.add(c.kode) }
    if (!s.satuan && c.satuan) s.satuan = c.satuan
    // Upah dan alat tidak punya kolom TKDN di sheet Bahan; nol di analisa berarti belum ditemukan, jadi tidak dipakai.
    if (s.tkdn === undefined && Number(c.tkdn) > 0) s.tkdn = c.tkdn
    const hitung = hargaAnalisa.get(s) ?? new Map<number, number>()
    hitung.set(c.harga, (hitung.get(c.harga) ?? 0) + 1)
    hargaAnalisa.set(s, hitung)
  }
  const hargaBeda: string[] = []
  for (const [s, hitung] of hargaAnalisa) {
    const urut = [...hitung].sort((x, y) => y[1] - x[1] || (x[0] === s.harga ? -1 : y[0] === s.harga ? 1 : 0))
    const pilih = urut[0][0]
    if (s.harga !== null && Math.round(s.harga) !== Math.round(pilih)) hargaBeda.push(s.nama)
    s.harga = pilih
  }
  const AWAL: Record<JenisSumberDaya, [string, number]> = { upah: ['L', 2], bahan: ['M', 3], alat: ['E', 2] }
  for (const jenis of ['upah', 'bahan', 'alat'] as const) {
    const [awal, digit] = AWAL[jenis]
    let n = Math.max(0, ...[...kodePakai].map((k) => Number(new RegExp(`^${awal}\\.(\\d+)$`).exec(k)?.[1] ?? 0)))
    for (const s of daftar) if (s.jenis === jenis && !s.kode) {
      let kode: string
      do { kode = `${awal}.${String(++n).padStart(digit, '0')}` } while (kodePakai.has(kode))
      s.kode = kode
      kodePakai.add(kode)
    }
  }
  if (hargaBeda.length) peringatan.push(`${hargaBeda.length} harga di sheet Bahan beda dengan analisa; dipakai harga analisa (${hargaBeda.slice(0, 5).join(', ')}${hargaBeda.length > 5 ? ', …' : ''}).`)

  // AHSP: komponen ganda dijumlah, koefisien 0 dibuang, analisa tanpa komponen dilewati
  const ahsp: HasilWorkbook['ahsp'] = []
  const hargaF = new Map<string, { satuan: string; f: bigint | null }>()
  const hargaSd = new Map(daftar.map((s) => [s.kode!, s]))
  for (const a of analisa) {
    if (ahsp.some((x) => x.kode === a.kode)) continue
    const koef = new Map<string, number>()
    for (const c of a.komponen) if (c.koef !== 0) { const kode = cari(c)!.kode!; koef.set(kode, (koef.get(kode) ?? 0) + c.koef) }
    if (!koef.size) { peringatan.push(`Analisa ${a.kode} (${teks(a.uraian)}) tanpa komponen, dilewati.`); continue }
    const komponen = [...koef].map(([kode, k]) => ({ kode_sumber_daya: kode, koefisien: parseDes(Math.round(k * 1e6) / 1e6)! }))
    ahsp.push({ kode: a.kode, uraian: teks(a.uraian), satuan: a.satuan || 'unit', overhead_persen: Math.min(10, Math.max(0, a.op)), komponen })
    const k: Komponen[] = komponen.map((x) => {
      const s = hargaSd.get(x.kode_sumber_daya)!
      return { sumber_daya_id: x.kode_sumber_daya, kode: x.kode_sumber_daya, nama: s.nama, jenis: s.jenis, satuan: s.satuan, koefisien: x.koefisien, harga: s.harga === null ? null : BigInt(Math.round(s.harga)) }
    })
    hargaF.set(a.kode, { satuan: a.satuan, f: hargaSatuanAhsp(k, Math.min(10, a.op)).harga })
    if (a.op > 10) peringatan.push(`Overhead + profit analisa ${a.kode} ${a.op}% melebihi 10%; dipakai 10%.`)
  }

  // Sheet rekap: sheet RAB yang dirujuk rumusnya
  const dirujuk = new Set<string>()
  // Rekap yang terlihat didahulukan: rekap tersembunyi biasanya sisa proyek sebelumnya
  const rekap = sheets.filter((s) => /rekap|recap/i.test(s.nama))
  const utama = (xs: SheetMentah[]) => { const u = xs.filter((s) => /^\s*re(k|c)ap\s*$/i.test(s.nama)); return u.length ? u : xs }
  const terlihat = rekap.filter((s) => !s.tersembunyi)
  for (const s of utama(terlihat.length ? terlihat : rekap)) for (const r of s.rumus ?? []) for (const f of r) {
    for (const m of (f ?? '').matchAll(/'([^']+)'!|([A-Za-z_][\w.]*)!/g)) dirujuk.add((m[1] ?? m[2]).trim().toLowerCase())
  }

  const sheetRab: SheetRab[] = []
  const info: HasilWorkbook['info'] = {}
  for (const s of sheets) {
    if (s === sBahan || s === sAnalisa || /^(bv|bd|bq|jp|backup|rpd|rekap|recap)\b/i.test(s.nama.trim())) continue
    const r = bacaRab(s)
    if (!r) continue
    Object.assign(info, { ...r.info, ...info })
    const item = r.item.map((x) => {
      const ref = x.kode ? hargaF.get(x.kode) : undefined
      const harga = Math.round(x.harga)
      // Analisa dipakai bila harga satuannya sama (±1 rupiah) dengan harga di RAB, supaya total impor = total Excel;
      // satuan boleh beda tulisan (Buah/Titik). Selain itu harga RAB dipakai langsung dan diberi catatan.
      const cocok = !!ref && ref.f !== null && Math.abs(Number(ref.f) - x.harga) <= 1
      if (ref && !cocok && !s.tersembunyi) {
        peringatan.push(`${s.nama}: ${x.uraian} (${x.kode}) harga di RAB (${rupiah(x.harga)}/${x.satuan}) beda dengan analisa (${ref.f === null ? 'belum lengkap' : rupiah(Number(ref.f))}/${ref.satuan}); dipakai harga RAB.`)
      }
      if (x.dinolkan) peringatan.push(`${s.nama}: ${x.uraian} jumlahnya 0 di Excel; diimpor dengan volume 0.`)
      return { kelompok: x.kelompok, kode_ahsp: cocok ? x.kode : null, uraian: x.uraian, satuan: x.satuan, volume: parseDes(x.volume) ?? (0n as Des), harga_manual: cocok ? null : BigInt(harga) }
    })
    const totalImpor = item.reduce((t, x) => t + Math.round((Number(x.volume) / 1e6) * Number(x.harga_manual ?? hargaF.get(x.kode_ahsp!)?.f ?? 0n)), 0)
    if (r.total && Math.abs(totalImpor - r.total) > 1000) {
      peringatan.push(`${s.nama}: total hasil impor ${rupiah(totalImpor)} beda dengan JUMLAH TOTAL di Excel ${rupiah(r.total)}; periksa sheet aslinya.`)
    }
    sheetRab.push({ sheet: s.nama, judul: r.judul, menu: menuDariJudul(r.judul), item, total: BigInt(Math.round(r.total)), dirujukRekap: dirujuk.has(s.nama.trim().toLowerCase()), ...(s.tersembunyi ? { tersembunyi: true } : {}) })
  }
  if (!sheetRab.some((x) => x.dirujukRekap)) for (const x of sheetRab) x.dirujukRekap = true

  const sumberDaya: SumberDayaImpor[] = daftar.map((s) => ({
    kode: s.kode!, nama: s.nama, jenis: s.jenis, satuan: s.satuan || 'unit', harga: BigInt(Math.max(0, Math.round(s.harga ?? 0))),
    ...(s.kategori ? { kategori: s.kategori } : {}),
    ...(s.tkdn ? { tkdn_persen: s.tkdn } : {}),
  }))
  return { sumberDaya, ahsp, sheetRab, peringatan: [...new Set(peringatan)], info }
}

/** Data impor RAB dari sheet terpilih (urutan sesuai workbook). */
export function keImporRab(h: HasilWorkbook, sheet: string[]): RabImporPintar {
  const pilih = h.sheetRab.filter((s) => sheet.includes(s.sheet))
  return {
    menu: pilih.map((s) => s.menu),
    item: pilih.flatMap((s, menuIndex) => s.item.map((x) => ({ ...x, menuIndex }))),
  }
}
