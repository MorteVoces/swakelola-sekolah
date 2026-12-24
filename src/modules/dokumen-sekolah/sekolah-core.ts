// Logika dokumen administrasi pihak sekolah: Laporan Pendahuluan, Laporan Kemajuan, BAST (nilai akhir setelah CCO).
import type { Jenjang, KategoriMenu } from '../../lib/db-types'
import { LABEL_KATEGORI } from '../ahsp-rab/rab-tabel-core'

/** Urutan kategori di dokumen sekolah. */
export const URUT_KATEGORI: KategoriMenu[] = ['bangun_baru', 'rehabilitasi', 'sanitasi', 'perabot', 'persiapan', 'management']


export interface BarisBantuan { id: string; nama: string; jumlah: number; satuan: string; nilai: number }

/** Tabel "Bantuan yang diterima sekolah": menu RAB dikelompokkan per kategori (urutan format sekolah). */
export function bantuanPerKategori(
  menu: { id: string; urutan: number; kategori: KategoriMenu; nama: string; jumlah: number; satuan: string }[],
  nilai: Map<string, number>,
) {
  const kelompok = URUT_KATEGORI.map((k) => ({
    kategori: k, label: LABEL_KATEGORI[k],
    baris: menu.filter((m) => m.kategori === k).sort((a, b) => a.urutan - b.urutan)
      .map((m): BarisBantuan => ({ id: m.id, nama: m.nama, jumlah: Number(m.jumlah), satuan: m.satuan, nilai: nilai.get(m.id) ?? 0 })),
  })).filter((k) => k.baris.length)
  return { kelompok, total: kelompok.reduce((s, k) => s + k.baris.reduce((t, b) => t + b.nilai, 0), 0) }
}

/** Dana tahap I: transaksi masuk paling awal. */
export function danaMasukPertama(trx: { tanggal: string; jenis: string; nominal: number }[]) {
  const m = trx.filter((t) => t.jenis === 'masuk').sort((a, b) => a.tanggal.localeCompare(b.tanggal))[0]
  return m ? { tanggal: m.tanggal, nominal: m.nominal } : null
}

export function ccoTerakhir<C extends { tanggal: string; status: 'usulan' | 'disetujui' }>(cco: C[]): C | null {
  return [...cco].filter((c) => c.status === 'disetujui').sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0] ?? null
}

/** Nilai akhir per menu = nilai RAB + Σ perubahan CCO disetujui pada item menu itu; pekerjaan baru CCO (tanpa item RAB) dijumlah terpisah. */
export function nilaiAkhirPerMenu(
  item: { id: string; menu_id: string; jumlah: bigint | null }[],
  cco: { id: string; status: 'usulan' | 'disetujui' }[],
  ccoItem: { cco_id: string; rab_item_id: string | null; volume_semula: number; volume_menjadi: number; harga_satuan: number }[],
) {
  const setuju = new Set(cco.filter((c) => c.status === 'disetujui').map((c) => c.id))
  const menuItem = new Map(item.map((i) => [i.id, i.menu_id]))
  const perMenu = new Map<string, number>()
  for (const i of item) perMenu.set(i.menu_id, (perMenu.get(i.menu_id) ?? 0) + Number(i.jumlah ?? 0n))
  let pekerjaanBaru = 0
  for (const b of ccoItem) {
    if (!setuju.has(b.cco_id)) continue
    const selisih = Math.round(Number(b.volume_menjadi) * Number(b.harga_satuan)) - Math.round(Number(b.volume_semula) * Number(b.harga_satuan))
    const m = b.rab_item_id ? menuItem.get(b.rab_item_id) : undefined
    if (m) perMenu.set(m, (perMenu.get(m) ?? 0) + selisih)
    else pekerjaanBaru += selisih
  }
  const total = [...perMenu.values()].reduce((s, n) => s + n, 0) + pekerjaanBaru
  return { perMenu, pekerjaanBaru, total }
}

export function direktoratPemberi(jenjang: Jenjang | string): string {
  if (jenjang === 'SLB') return 'Direktorat Pendidikan Khusus dan Pendidikan Layanan Khusus'
  if (jenjang === 'TK-PAUD') return 'Direktorat Pendidikan Anak Usia Dini'
  if (jenjang === 'SMP') return 'Direktorat Sekolah Menengah Pertama'
  if (jenjang === 'SMA') return 'Direktorat Sekolah Menengah Atas'
  return 'Direktorat Sekolah Dasar'
}
