// Nilai kontrak dan anggaran per komponen. Satu-satunya sumber angka anggaran untuk Laporan sesuai anggaran, LPJ, dan BAST,
// supaya ketiganya selalu sama: RAB + perubahan CCO disetujui + PPN, dibulatkan seperti rekap RAB.
import type { StatusCcoDok, RabItem, RabKomponen, RabMenu } from '../../lib/db-types'
import { hitungRab, biayaPerJenis, type BarisRab } from '../ahsp-rab/ahsp-core'
import { keBarisRab } from '../ahsp-rab/rab-data'
import { nilaiAkhirPerMenu } from '../dokumen-sekolah/sekolah-core'
import type { KategoriTrx, Trx } from './keuangan-core'

export interface RabNilai { menu: Pick<RabMenu, 'id' | 'kategori'>[]; item: RabItem[]; komponen: RabKomponen[]; pengaturan: { ppn_aktif?: boolean; ppn_persen?: number | string } | null }
export interface CcoNilai {
  cco: { id: string; status: StatusCcoDok }[]
  item: { cco_id: string; rab_item_id: string | null; volume_semula: number; volume_menjadi: number; harga_satuan: number }[]
}

/** Nilai RAB per item (sebelum CCO). */
export function nilaiItem(rab: Pick<RabNilai, 'item' | 'komponen'>) {
  const baris = keBarisRab(rab.item, rab.komponen)
  const jumlah = new Map(hitungRab(baris).baris.map((h) => [h.id, h.jumlah]))
  return baris.map((b) => ({ id: b.id, menu_id: b.menu_id, jumlah: jumlah.get(b.id) ?? null }))
}

/** Nilai akhir pekerjaan; `total` = nilai kontrak (PPN dan pembulatan ke bawah kelipatan 1.000, sama dengan rekap RAB). */
export function nilaiKontrakAkhir(rab: RabNilai, cco: CcoNilai) {
  const n = nilaiAkhirPerMenu(nilaiItem(rab), cco.cco, cco.item)
  const persenPpn = rab.pengaturan?.ppn_aktif ? Number(rab.pengaturan.ppn_persen ?? 0) : 0
  const ppn = Math.round((n.total * persenPpn) / 100)
  // Tanpa PPN pun rekap RAB membulatkan nilai kontraknya
  const total = Math.floor((n.total + ppn) / 1000) * 1000
  return { perMenu: n.perMenu, pekerjaanBaru: n.pekerjaanBaru, jumlah: n.total, persenPpn, ppn, pembulatan: total - n.total - ppn, total }
}

/** Baris di antara jumlah pekerjaan dan nilai kontrak; kosong bila keduanya sama. */
export const rincianTotal = (k: Pick<ReturnType<typeof nilaiKontrakAkhir>, 'jumlah' | 'persenPpn' | 'ppn' | 'pembulatan' | 'total'>): { label: string; nilai: number }[] =>
  k.total === k.jumlah ? [] : [
    { label: 'Jumlah nilai pekerjaan', nilai: k.jumlah },
    ...(k.ppn ? [{ label: `PPN ${k.persenPpn.toLocaleString('id-ID')}%`, nilai: k.ppn }] : []),
    ...(k.pembulatan ? [{ label: 'Pembulatan', nilai: k.pembulatan }] : []),
  ]

export type KunciAnggaran = 'bahan' | 'upah' | 'alat' | 'manajemen' | 'lumpsum' | 'umum' | 'cco' | 'ppn' | 'bulat'
export interface BarisAnggaran { kunci: KunciAnggaran; label: string; anggaran: number; realisasi: number }

/** Bagi nilai satu item ke bahan/upah/alat menurut komponen analisanya; sisanya biaya umum & keuntungan. */
function bagiItem(b: BarisRab, nilai: number) {
  const per = biayaPerJenis(b)
  const persen = b.overhead ?? 0
  const dasar = per.bahan + per.upah + per.alat
  if (dasar <= 0) return { bahan: 0, upah: 0, alat: 0, umum: 0, lumpsum: nilai }
  const langsung = Math.round(nilai / (1 + persen / 100))
  const upah = Math.round((langsung * per.upah) / dasar)
  const alat = Math.round((langsung * per.alat) / dasar)
  // Pembulatan jatuh ke komponen terakhir, jadi jumlahnya selalu tepat sama dengan nilai item
  const bahan = per.bahan > 0 ? langsung - upah - alat : 0
  const sisa = langsung - bahan - upah - alat
  return { bahan, upah: upah + (per.upah > 0 ? sisa : 0), alat: alat + (per.upah > 0 ? 0 : sisa), umum: nilai - langsung, lumpsum: 0 }
}

const KATEGORI: Partial<Record<KunciAnggaran, KategoriTrx[]>> = {
  bahan: ['bahan'], upah: ['upah'], alat: ['alat'], manajemen: ['transport', 'operasional'], lumpsum: ['lainnya'],
}

/** Anggaran (nilai kontrak akhir) dan realisasi buku kas per komponen. Jumlah kolom anggaran = `nilaiKontrakAkhir().total`. */
export function anggaranPerKomponen(rab: RabNilai, cco: CcoNilai, trx: Pick<Trx, 'jenis' | 'kategori' | 'nominal'>[]): BarisAnggaran[] {
  const k = nilaiKontrakAkhir(rab, cco)
  const j: Record<'bahan' | 'upah' | 'alat' | 'manajemen' | 'lumpsum' | 'umum', number> = { bahan: 0, upah: 0, alat: 0, manajemen: 0, lumpsum: 0, umum: 0 }
  const manajemen = new Set(rab.menu.filter((m) => m.kategori === 'management').map((m) => m.id))
  // Nilai akhir per item: tiap item dianggap satu "menu" sehingga aturan CCO-nya sama persis
  const akhir = nilaiAkhirPerMenu(nilaiItem(rab).map((i) => ({ ...i, menu_id: i.id })), cco.cco, cco.item).perMenu
  for (const b of keBarisRab(rab.item, rab.komponen)) {
    const nilai = akhir.get(b.id) ?? 0
    if (manajemen.has(b.menu_id)) j.manajemen += nilai
    else if (b.harga_manual !== null) j.lumpsum += nilai
    else { const x = bagiItem(b, nilai); for (const y of Object.keys(x) as (keyof typeof x)[]) j[y] += x[y] }
  }
  const baris: [KunciAnggaran, string, number][] = [
    ['bahan', 'Bahan/material', j.bahan], ['upah', 'Upah tenaga', j.upah], ['alat', 'Sewa alat', j.alat],
    ['manajemen', 'Manajemen, transport, dan operasional', j.manajemen], ['lumpsum', 'Pekerjaan lumpsum dan lainnya', j.lumpsum],
    ['umum', 'Biaya umum dan keuntungan', j.umum], ['cco', 'Pekerjaan tambah (CCO)', k.pekerjaanBaru],
    ['ppn', `PPN ${k.persenPpn.toLocaleString('id-ID')}%`, k.ppn], ['bulat', 'Pembulatan', k.pembulatan],
  ]
  return baris.map(([kunci, label, anggaran]) => ({
    kunci, label, anggaran,
    realisasi: trx.filter((t) => t.jenis === 'keluar' && KATEGORI[kunci]?.includes(t.kategori)).reduce((s, t) => s + t.nominal, 0),
  })).filter((b) => b.anggaran || b.realisasi || b.kunci === 'bahan' || b.kunci === 'upah' || b.kunci === 'alat')
}
