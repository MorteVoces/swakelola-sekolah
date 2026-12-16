// Panel cetak per peran (ala RumpakaSupervisor): tab jenis laporan, dokumen per tab, dan URL bundel beberapa dokumen.
import type { Jabatan } from '../../lib/db-types'

export type TabCetak = 'perencanaan' | 'harian' | 'mingguan' | 'bulanan' | 'akhir' | 'surat' | 'keuangan'
export const LABEL_TAB_CETAK: Record<TabCetak, string> = {
  perencanaan: 'Perencanaan', harian: 'Harian', mingguan: 'Mingguan', bulanan: 'Bulanan', akhir: 'Akhir', surat: 'Surat & BA', keuangan: 'Keuangan',
}
const URUT: TabCetak[] = ['perencanaan', 'harian', 'mingguan', 'bulanan', 'akhir', 'surat', 'keuangan']
const MILIK: Record<TabCetak, Jabatan[]> = {
  perencanaan: ['perencana'], harian: ['pengawas'], mingguan: ['pengawas'], bulanan: ['pengawas', 'admin'], akhir: ['pengawas'], surat: ['pengawas', 'admin'], keuangan: ['admin'],
}
/** Periode yang dipilih di tab: tanggal harian, minggu, bulan (YYYY-MM). */
export const PERIODE_TAB: Partial<Record<TabCetak, 'tanggal' | 'minggu' | 'bulan'>> = { harian: 'tanggal', mingguan: 'minggu', bulanan: 'bulan', keuangan: 'bulan' }

export function daftarTabCetak(o: { teamLeader: boolean; jabatan: Jabatan[]; intip?: boolean }): TabCetak[] {
  if (o.teamLeader || o.intip) return URUT
  return URUT.filter((t) => MILIK[t].some((j) => o.jabatan.includes(j)))
}

export interface Periode { tanggal: string; minggu: number; bulan: string; cco: { id: string; nomor: string; status: 'usulan' | 'disetujui' }[] }
export interface DokCetak { path: string; label: string }

/** Dokumen satu tab (path relatif terhadap /proyek/:id/). Tab berperiode kosong bila periodenya belum ada. */
export function dokumenTab(tab: TabCetak, p: Periode, o: { kerusakan?: boolean } = {}): DokCetak[] {
  switch (tab) {
    case 'perencanaan': return [
      { path: 'cetak/rab', label: 'RAB, analisa & rekap' }, { path: 'cetak/boq', label: 'BOQ' }, { path: 'cetak/rks', label: 'RKS' },
      { path: 'cetak/rpd', label: 'RPD (penggunaan dana)' }, { path: 'cetak/rpd-mingguan', label: 'Penarikan dana per minggu' },
      { path: 'cetak/kurva-s', label: 'Kurva S rencana (standar)' },
      { path: 'cetak/kurva-s?templat=klasik', label: 'Jadwal pelaksanaan (kurva S klasik)' },
      ...(o.kerusakan ? [{ path: 'cetak/kerusakan', label: 'Penilaian kerusakan bangunan' }] : []),
      { path: 'cetak/papan-nama', label: 'Papan nama' },
    ]
    case 'harian': return p.tanggal ? [{ path: `cetak/harian/${p.tanggal}`, label: 'Laporan harian' }] : []
    case 'mingguan': return p.minggu ? [
      { path: `cetak/mingguan/${p.minggu}`, label: `Laporan mingguan ke-${p.minggu} (P2SP)` },
      { path: `cetak/mingguan/${p.minggu}/fasilitator`, label: `Laporan mingguan ke-${p.minggu} (fasilitator)` },
    ] : []
    case 'bulanan': return p.bulan ? [{ path: `cetak/bulanan/${p.bulan}`, label: 'Laporan bulanan' }] : []
    case 'akhir': return [
      { path: 'cetak/pendahuluan', label: 'Laporan pendahuluan 0% (foto 0%)' },
      { path: 'cetak/kemajuan-50', label: 'Laporan kemajuan 50% (foto 0–50%)' },
      { path: 'cetak/akhir-100', label: 'Laporan akhir 100% (foto 0–100%)' },
      { path: 'cetak/kurva-s', label: 'Kurva S' },
    ]
    case 'surat': return [
      { path: 'cetak/mc0', label: 'BA MC 0%' },
      ...p.cco.map((c) => ({ path: `cetak/cco/${c.id}`, label: `BA CCO ${c.nomor || 'tanpa nomor'}${c.status === 'usulan' ? ' (usulan)' : ''}` })),
      { path: 'cetak/sekolah/pendahuluan', label: 'Laporan pendahuluan (sekolah)' },
      { path: 'cetak/sekolah/kemajuan', label: 'Laporan kemajuan (sekolah)' },
      { path: 'cetak/sekolah/bast/p2sp', label: 'BAST P2SP → Kepala Sekolah' },
      { path: 'cetak/sekolah/bast/dinas', label: 'BAST Kepala Sekolah → PPK' },
    ]
    case 'keuangan': return [
      ...(p.bulan ? (['bku', 'tunai', 'bank', 'pajak'] as const).map((j) => ({ path: `keuangan/cetak/buku/${j}/${p.bulan}`, label: { bku: 'Buku kas umum', tunai: 'Buku kas tunai', bank: 'Buku bank', pajak: 'Buku pajak' }[j] }))
        .concat([{ path: `keuangan/cetak/upah/${p.bulan}`, label: 'Upah & HOK' }]) : []),
      { path: 'keuangan/cetak/material', label: 'Buku material' },
      { path: 'cetak/kebutuhan', label: 'Kebutuhan material & HOK' },
      { path: 'keuangan/cetak/anggaran', label: 'Laporan sesuai anggaran' },
      { path: 'keuangan/cetak/lpj', label: 'LPJ keuangan' },
    ]
  }
}

export function urlBundel(proyekId: string, judul: string, path: string[]): string {
  const q = new URLSearchParams({ judul })
  for (const p of path) q.append('d', p)
  return `/proyek/${proyekId}/cetak/bundel?${q.toString()}`
}
