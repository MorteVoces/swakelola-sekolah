// Struktur tim dan rincian tugas tiap peran (murni). Isinya mengikuti hak di database: kalau hak suatu peran berubah,
// ubah juga teks di sini.
import { JABATAN, type Jabatan, type Pengguna } from '../../lib/db-types'
import { LABEL_JABATAN } from './akses-core'
import { peranUtama, type Petugas } from './petugas-core'

export type Peran = Jabatan | 'tl'
export const LABEL_PERAN: Record<Peran, string> = { tl: 'Team Leader', ...LABEL_JABATAN }

export interface Jobdesk { ringkas: string; tugas: string[]; hasil: string }
export const JOBDESK: Record<Peran, Jobdesk> = {
  tl: {
    ringkas: 'Memimpin tim dan mengambil keputusan di semua sekolah.',
    tugas: [
      'Membagi petugas ke tiap sekolah',
      'Menyetujui atau mengembalikan CCO dan revisi jadwal',
      'Membuka kembali RAB, kurva S, dan buku yang sudah dikunci',
      'Memantau proyek yang terlambat atau belum lengkap',
      'Mengatur Keuangan Team Leader',
    ],
    hasil: 'Keputusan yang ditunggu tim',
  },
  perencana: {
    ringkas: 'Menyiapkan rencana sebelum pekerjaan dimulai.',
    tugas: [
      'Membuat proyek dan mengisi data sekolah',
      'Mengisi analisis kerusakan',
      'Menghitung backup volume dan menyusun RAB beserta analisanya',
      'Menyusun dan mengunci kurva S rencana',
      'Meminta RAB dicek, lalu memperbaikinya bila dikembalikan',
    ],
    hasil: 'RAB dan kurva S yang siap dikerjakan',
  },
  pengawas: {
    ringkas: 'Memeriksa RAB dan mengawasi pekerjaan di lapangan.',
    tugas: [
      'Memeriksa RAB, lalu mengunci atau mengembalikannya dengan catatan',
      'Mengukur MC 0% dan mengisi backup volume lapangan',
      'Mengisi laporan harian dan mingguan',
      'Mengunggah foto pekerjaan',
      'Mengajukan CCO dan revisi jadwal ke Team Leader',
    ],
    hasil: 'Laporan progres dan foto yang lengkap',
  },
  admin: {
    ringkas: 'Mengurus uang, pembelian, dan dokumen sekolah.',
    tugas: [
      'Mencatat uang masuk dan keluar beserta buktinya',
      'Mencatat pembayaran upah dan pajak',
      'Melengkapi berkas pengadaan (PBJ) dan logistik material',
      'Menutup buku tiap bulan',
      'Mencetak kuitansi, buku kas, dan dokumen laporan sekolah',
    ],
    hasil: 'Buku kas dan dokumen laporan yang rapi',
  },
}

/** Urutan serah terima pekerjaan antar peran. */
export const ALUR: { peran: Peran; teks: string }[] = [
  { peran: 'tl', teks: 'Menunjuk petugas sekolah' },
  { peran: 'perencana', teks: 'Menyusun RAB dan kurva S' },
  { peran: 'pengawas', teks: 'Memeriksa dan mengunci RAB' },
  { peran: 'pengawas', teks: 'Melaporkan pekerjaan tiap hari' },
  { peran: 'admin', teks: 'Mencatat belanja dan buktinya' },
  { peran: 'tl', teks: 'Memutuskan CCO dan revisi jadwal' },
  { peran: 'admin', teks: 'Menyelesaikan dokumen laporan' },
]

export interface Kursi { peran: Peran; orang: { id: string; nama: string; sekolah: number }[] }

/** Siapa duduk di peran apa. Tanpa `proyekId`: semua anggota aktif, menurut tugasnya atau peran utamanya. */
export function strukturTim(orang: Pengguna[], tugas: Petugas[], berjalan: ReadonlySet<string>, proyekId = ''): Kursi[] {
  const aktif = orang.filter((o) => o.aktif)
  const berlaku = tugas.filter((t) => berjalan.has(t.proyek_id) && (!proyekId || t.proyek_id === proyekId))
  const isi = (j: Jabatan) => aktif.filter((o) => !o.team_leader).flatMap((o) => {
    const sekolah = berlaku.filter((t) => t.pengguna_id === o.id && t.jabatan === j).length
    return sekolah || (!proyekId && peranUtama(o, berlaku) === j) ? [{ id: o.id, nama: o.nama, sekolah }] : []
  })
  return [
    { peran: 'tl', orang: aktif.filter((o) => o.team_leader).map((o) => ({ id: o.id, nama: o.nama, sekolah: 0 })) },
    ...JABATAN.map((j) => ({ peran: j, orang: isi(j) })),
  ]
}

/** Teks siap tempel di grup chat tim. */
export function teksPembagian(judul: string, kursi: Kursi[]): string {
  return [`Pembagian tugas ${judul}`, ...kursi.map((k) => [
    `${LABEL_PERAN[k.peran]}: ${k.orang.map((o) => o.nama).join(', ') || 'belum ada'}`,
    ...JOBDESK[k.peran].tugas.map((t) => `- ${t}`),
  ].join('\n'))].join('\n\n')
}
