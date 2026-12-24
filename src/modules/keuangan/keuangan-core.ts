// Logika murni keuangan. Buku resmi = hasil hitung dari transaksi; tidak pernah diisi tangan.
import type { JenisTenaga } from '../pengawasan/progres-core'

export type Kas = 'tunai' | 'bank'
export type JenisTrx = 'masuk' | 'keluar' | 'pindah'
export type KategoriTrx = 'dana_masuk' | 'bahan' | 'upah' | 'alat' | 'transport' | 'operasional' | 'pindah_buku' | 'lainnya'
export const LABEL_KATEGORI_TRX: Record<KategoriTrx, string> = {
  dana_masuk: 'Dana masuk', bahan: 'Bahan/material', upah: 'Upah tenaga', alat: 'Sewa alat', transport: 'Transport P2SP',
  operasional: 'Operasional', pindah_buku: 'Pindah buku', lainnya: 'Lainnya',
}
export type JenisPajak = 'ppn' | 'pph21' | 'pph22' | 'pph23' | 'pph4_2'
export const LABEL_PAJAK: Record<JenisPajak, string> = { ppn: 'PPN', pph21: 'PPh 21', pph22: 'PPh 22', pph23: 'PPh 23', pph4_2: 'PPh 4 ayat 2' }

export interface Trx {
  id: string
  tanggal: string
  uraian: string
  jenis: JenisTrx
  kas: Kas
  ke_kas: Kas | null
  kategori: KategoriTrx
  nominal: number
  penerima: string
  nomor_bukti: string
  /** Kuitansi BOSP (migrasi 20261224000001). */
  kode_rekening?: string
  kode_kegiatan?: string
  /** Pemilik/direktur toko yang menandatangani kuitansi. */
  penerima_wakil?: string
  penerima_jabatan?: string
  dibuat_pada?: string
}
export interface Pajak { id: string; transaksi_id: string; jenis: JenisPajak; nominal: number; disetor_pada: string | null
  /** Nomor Transaksi Penerimaan Negara dari bukti setor. */
  ntpn?: string
}

/** ≤ Rp10 juta nota, Rp10–50 juta kwitansi, > Rp50 juta SPK (spec §6). Bukti bayar yang dicetak: lihat bukti-core.ts. */
export function jenisBukti(nominal: number): 'nota' | 'kwitansi' | 'spk' {
  return nominal <= 10_000_000 ? 'nota' : nominal <= 50_000_000 ? 'kwitansi' : 'spk'
}

export interface BarisBuku { id: string; tanggal: string; uraian: string; nomor_bukti: string; debet: number; kredit: number; saldo: number }
export interface Buku { saldoAwal: number; baris: BarisBuku[]; totalDebet: number; totalKredit: number; saldoAkhir: number }

/** Pengaruh transaksi pada satu buku: [debet, kredit]. 'semua' = BKU (pindah buku saling meniadakan). */
function pengaruh(t: Trx, buku: Kas | 'semua'): [number, number] | null {
  if (buku === 'semua') {
    if (t.jenis === 'masuk') return [t.nominal, 0]
    if (t.jenis === 'keluar') return [0, t.nominal]
    return [t.nominal, t.nominal]
  }
  if (t.jenis === 'pindah') {
    if (t.kas === buku) return [0, t.nominal]
    if (t.ke_kas === buku) return [t.nominal, 0]
    return null
  }
  if (t.kas !== buku) return null
  return t.jenis === 'masuk' ? [t.nominal, 0] : [0, t.nominal]
}

const nomorSetor = (p: Pajak) => (p.ntpn?.trim() ? `NTPN ${p.ntpn.trim()}` : '')

interface Kejadian { id: string; tanggal: string; uraian: string; nomor_bukti: string; kas: Kas; trx?: Trx; debet: number; kredit: number }

/**
 * Kejadian kas: transaksi, ditambah pajak yang dipungut (diterima, debet) pada tanggal transaksi dan
 * disetor (kredit) pada tanggal setor, di kas tempat transaksinya dibayar (spec §6: baris "diterima/disetor pajak").
 */
function kejadianPajak(trx: Trx[], pajak: Pajak[]): Kejadian[] {
  const per = new Map(trx.map((t) => [t.id, t]))
  return pajak.flatMap((p) => {
    const t = per.get(p.transaksi_id)
    if (!t) return []
    const dasar = { kas: t.kas, nomor_bukti: t.nomor_bukti }
    const terima: Kejadian = { ...dasar, id: `${p.id}-d`, tanggal: t.tanggal, uraian: `Diterima ${LABEL_PAJAK[p.jenis]}: ${t.uraian}`, debet: p.nominal, kredit: 0 }
    return p.disetor_pada
      ? [terima, { ...dasar, id: `${p.id}-k`, tanggal: p.disetor_pada, uraian: `Disetor ${LABEL_PAJAK[p.jenis]}: ${t.uraian}`, nomor_bukti: nomorSetor(p), debet: 0, kredit: p.nominal }]
      : [terima]
  })
}

export function bukuKas(trx: Trx[], buku: Kas | 'semua', dari: string, sampai: string, pajak: Pajak[] = []): Buku {
  const kej: Kejadian[] = [
    ...trx.flatMap((t) => {
      const p = pengaruh(t, buku)
      return p ? [{ id: t.id, tanggal: t.tanggal, uraian: t.uraian, nomor_bukti: t.nomor_bukti, kas: t.kas, debet: p[0], kredit: p[1] }] : []
    }),
    ...kejadianPajak(trx, pajak).filter((k) => buku === 'semua' || k.kas === buku),
  ]
  // urut tanggal; pada tanggal sama transaksi lebih dulu dari pajaknya
  kej.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || Number(/-[dk]$/.test(a.id)) - Number(/-[dk]$/.test(b.id)) || a.id.localeCompare(b.id))
  let saldo = 0
  let saldoAwal = 0
  const baris: BarisBuku[] = []
  for (const k of kej) {
    if (k.tanggal > sampai) continue
    saldo += k.debet - k.kredit
    if (k.tanggal < dari) { saldoAwal = saldo; continue }
    baris.push({ id: k.id, tanggal: k.tanggal, uraian: k.uraian, nomor_bukti: k.nomor_bukti, debet: k.debet, kredit: k.kredit, saldo })
  }
  const totalDebet = baris.reduce((s, b) => s + b.debet, 0)
  const totalKredit = baris.reduce((s, b) => s + b.kredit, 0)
  return { saldoAwal, baris, totalDebet, totalKredit, saldoAkhir: saldo }
}

/** Buku bank format klien (BUKU BANK.xlsx): hanya mutasi rekening; pungutan/setoran pajak dicatat di BKU & buku pajak. */
export function bukuBank(trx: Trx[], dari: string, sampai: string): Buku {
  return bukuKas(trx, 'bank', dari, sampai)
}

/** Buku pembantu pajak: pungutan (debet) pada tanggal transaksi, setoran (kredit) pada tanggal setor. */
export function bukuPajak(trx: Trx[], pajak: Pajak[], dari: string, sampai: string): Buku & { belumDisetor: number } {
  const tgl = new Map(trx.map((t) => [t.id, t]))
  const kejadian: { id: string; tanggal: string; uraian: string; nomor_bukti: string; debet: number; kredit: number }[] = []
  for (const p of pajak) {
    const t = tgl.get(p.transaksi_id)
    if (!t) continue
    kejadian.push({ id: `${p.id}-d`, tanggal: t.tanggal, uraian: `Dipungut ${LABEL_PAJAK[p.jenis]}: ${t.uraian}`, nomor_bukti: t.nomor_bukti, debet: p.nominal, kredit: 0 })
    if (p.disetor_pada) kejadian.push({ id: `${p.id}-k`, tanggal: p.disetor_pada, uraian: `Disetor ${LABEL_PAJAK[p.jenis]}: ${t.uraian}`, nomor_bukti: nomorSetor(p), debet: 0, kredit: p.nominal })
  }
  kejadian.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id.localeCompare(b.id))
  let saldo = 0
  let saldoAwal = 0
  const baris: BarisBuku[] = []
  for (const k of kejadian) {
    if (k.tanggal > sampai) continue
    saldo += k.debet - k.kredit
    if (k.tanggal < dari) { saldoAwal = saldo; continue }
    baris.push({ ...k, saldo })
  }
  const totalDebet = baris.reduce((s, b) => s + b.debet, 0)
  const totalKredit = baris.reduce((s, b) => s + b.kredit, 0)
  return { saldoAwal, baris, totalDebet, totalKredit, saldoAkhir: saldo, belumDisetor: saldo }
}

export interface Pekerja { id: string; nama: string; jenis: JenisTenaga; upah_harian: number }
export interface HariKerja { pekerja_id: string; tanggal: string; hari: number }

export function rekapUpah(pekerja: Pekerja[], hari: HariKerja[], dari: string, sampai: string) {
  const dalam = hari.filter((h) => h.tanggal >= dari && h.tanggal <= sampai)
  const hok: Record<JenisTenaga, number> = { pekerja: 0, tukang: 0, kepala_tukang: 0, mandor: 0 }
  const baris = pekerja.map((p) => {
    const h = dalam.filter((x) => x.pekerja_id === p.id).reduce((s, x) => s + x.hari, 0)
    hok[p.jenis] += h
    return { id: p.id, nama: p.nama, jenis: p.jenis, upah_harian: p.upah_harian, hari: h, upah: Math.round(h * p.upah_harian) }
  }).filter((b) => b.hari > 0)
  return { baris, hok, total: baris.reduce((s, b) => s + b.upah, 0) }
}

export function saldoMaterial(mutasi: { nama: string; satuan: string; jenis: 'masuk' | 'keluar'; volume: number }[]) {
  const peta = new Map<string, { nama: string; satuan: string; masuk: number; keluar: number; saldo: number }>()
  for (const m of mutasi) {
    const nama = m.nama.trim()
    const k = `${nama.toLowerCase()}|${m.satuan.trim().toLowerCase()}`
    const r = peta.get(k) ?? { nama: nama.charAt(0).toUpperCase() + nama.slice(1), satuan: m.satuan.trim(), masuk: 0, keluar: 0, saldo: 0 }
    if (m.jenis === 'masuk') r.masuk += m.volume
    else r.keluar += m.volume
    r.saldo = r.masuk - r.keluar
    peta.set(k, r)
  }
  return [...peta.values()].sort((a, b) => a.nama.localeCompare(b.nama))
}

export function sisaPlafon(p: { id: string; plafon: number }, aktual: { pelaksana_id: string; nominal: number }[]) {
  const terpakai = aktual.filter((a) => a.pelaksana_id === p.id).reduce((s, a) => s + a.nominal, 0)
  return { terpakai, sisa: p.plafon - terpakai, persen: p.plafon > 0 ? Math.round((terpakai / p.plafon) * 10000) / 100 : 0 }
}

/** Ringkasan LPJ keuangan akhir: semua angka dihitung dari buku (bukan dirancang dari RAB). */
export function rekapLpj(trx: Trx[], pajak: Pajak[], sampai: string) {
  const s = trx.filter((t) => t.tanggal <= sampai)
  const masuk = s.filter((t) => t.jenis === 'masuk').reduce((a, t) => a + t.nominal, 0)
  const keluarTrx = s.filter((t) => t.jenis === 'keluar')
  const keluar = keluarTrx.reduce((a, t) => a + t.nominal, 0)
  const kat = new Map<KategoriTrx, number>()
  for (const t of keluarTrx) kat.set(t.kategori, (kat.get(t.kategori) ?? 0) + t.nominal)
  const perKategori = [...kat].map(([kategori, nominal]) => ({ kategori, nominal })).sort((a, b) => b.nominal - a.nominal)
  const pj = pajak.filter((p) => s.some((t) => t.id === p.transaksi_id))
  const dipungut = pj.reduce((a, p) => a + p.nominal, 0)
  const disetor = pj.filter((p) => p.disetor_pada && p.disetor_pada <= sampai).reduce((a, p) => a + p.nominal, 0)
  const saldoBank = bukuKas(s, 'bank', '2000-01-01', sampai, pj).saldoAkhir
  const saldoTunai = bukuKas(s, 'tunai', '2000-01-01', sampai, pj).saldoAkhir
  const saldoBku = saldoBank + saldoTunai
  const bulan = [...new Set(s.map((t) => t.tanggal.slice(0, 7)).concat(pj.flatMap((p) => (p.disetor_pada && p.disetor_pada <= sampai ? [p.disetor_pada.slice(0, 7)] : []))))].sort()
  const perBulan = bulan.map((b) => {
    const [y, m] = b.split('-').map(Number)
    const akhir = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
    const k = bukuKas(s, 'semua', `${b}-01`, akhir < sampai ? akhir : sampai, pj)
    // pindah buku muncul di BKU sebagai debet sekaligus kredit; tidak dihitung sebagai penerimaan/pengeluaran
    const pindah = s.filter((t) => t.jenis === 'pindah' && t.tanggal.startsWith(b)).reduce((a, t) => a + t.nominal, 0)
    return { bulan: b, masuk: k.totalDebet - pindah, keluar: k.totalKredit - pindah, saldo: k.saldoAkhir }
  })
  return { masuk, keluar, perKategori, saldoBank, saldoTunai, saldoBku, sisaDana: saldoBku - (dipungut - disetor), pajak: { dipungut, disetor, belum: dipungut - disetor }, perBulan }
}

/**
 * Kekurangan saldo (rupiah) di kas asal bila transaksi ini dicatat; 0 = cukup. Dihitung sejak tanggal transaksi, jadi
 * pengeluaran bertanggal mundur yang membuat hari sesudahnya minus juga ketahuan.
 */
export function kekuranganSaldo(trx: Trx[], pajak: Pajak[], baru: Pick<Trx, 'id' | 'tanggal' | 'jenis' | 'kas' | 'ke_kas' | 'nominal'>, pajakBaru: Omit<Pajak, 'id' | 'transaksi_id'>[] = []): number {
  if (baru.jenis === 'masuk') return 0
  const daftar = [...trx.filter((t) => t.id !== baru.id), { uraian: '', kategori: 'lainnya' as const, penerima: '', nomor_bukti: '', ...baru }]
  const pj = [...pajak.filter((p) => p.transaksi_id !== baru.id), ...pajakBaru.map((p, i) => ({ ...p, id: `baru-${i}`, transaksi_id: baru.id }))]
  // Saldo akhir tiap hari; urutan di dalam hari yang sama tidak bermakna
  const akhirHari = new Map(bukuKas(daftar, baru.kas, baru.tanggal, '9999-12-31', pj).baris.map((b) => [b.tanggal, b.saldo]))
  return Math.max(0, -Math.min(0, ...akhirHari.values()))
}

export interface SaringanTrx { cari: string; bulan: string; kategori: KategoriTrx | ''; kas: Kas | '' }
export const SARINGAN_KOSONG: SaringanTrx = { cari: '', bulan: '', kategori: '', kas: '' }

/** Cari di uraian, penerima, nomor bukti, dan nominal; bulan berbentuk "2026-08". */
export function saringTrx<T extends Pick<Trx, 'tanggal' | 'uraian' | 'penerima' | 'nomor_bukti' | 'nominal' | 'kategori' | 'kas' | 'ke_kas'>>(trx: T[], s: SaringanTrx): T[] {
  const kata = s.cari.trim().toLowerCase()
  const digit = /^[\d.\s]+$/.test(kata) ? kata.replace(/\D/g, '') : ''
  return trx.filter((t) =>
    (!s.bulan || t.tanggal.startsWith(s.bulan)) && (!s.kategori || t.kategori === s.kategori) && (!s.kas || t.kas === s.kas || t.ke_kas === s.kas)
    && (!kata || `${t.uraian} ${t.penerima} ${t.nomor_bukti}`.toLowerCase().includes(kata) || (!!digit && String(t.nominal).includes(digit))))
}
