// Halaman pertama saat proyek dibuka: ringkasan singkat + menu modul proyek.
import { Link, useParams } from 'react-router-dom'
import type { Proyek } from '../../lib/db-types'
import { formatRupiah } from '../../lib/format'
import { useRingkasanProyek } from '../dashboard/RingkasanProyek'
import { formatPersen } from '../pengawasan/ringkas'
import { useProyek } from './api'

interface Menu { judul: string; ke: string; ket: string }

function daftarMenu(p: Proyek): { grup: string; menu: Menu[] }[] {
  const d = `/proyek/${p.id}`
  return [
    {
      grup: 'Utama',
      menu: [
        { judul: 'RAB', ke: `${d}/rab`, ket: p.status_rab === 'disahkan' ? 'Disahkan · rincian, kebutuhan material & HOK' : 'Draf · susun dan sahkan RAB' },
        { judul: 'Kurva S & jadwal', ke: `${d}/jadwal`, ket: 'Rencana mingguan, realisasi, deviasi' },
        { judul: 'Dokumen', ke: `${d}/laporan`, ket: 'Cetak laporan 0%, harian, mingguan, bulanan, 50%, akhir' },
        { judul: 'Galeri foto', ke: `${d}/galeri`, ket: 'Foto lapangan bertag per menu dan tahap' },
        { judul: 'Kop & info proyek', ke: `${d}/info`, ket: 'Data sekolah, pejabat, tanda tangan, logo, tim' },
        { judul: 'Analisis kerusakan', ke: `${d}/kerusakan`, ket: 'Kondisi eksisting dan tingkat kerusakan per ruang' },
      ],
    },
    {
      grup: 'Pengawasan',
      menu: [
        { judul: 'Laporan harian', ke: `${d}/harian`, ket: 'Tenaga, alat, material, cuaca, kegiatan' },
        { judul: 'MC 0%', ke: `${d}/mc0`, ket: 'Volume terukur awal dan berita acara' },
        { judul: 'CCO', ke: `${d}/cco`, ket: 'Usulan dan persetujuan perubahan volume' },
      ],
    },
    {
      grup: 'Keuangan',
      menu: [
        { judul: 'Keuangan', ke: `${d}/keuangan`, ket: 'Transaksi, pajak, upah, material, transport, aktual' },
        { judul: 'PBJ', ke: `${d}/pbj`, ket: 'Perencanaan, pembandingan, negosiasi, pemesanan, pemeriksaan, BAST' },
        { judul: 'Cetak buku & laporan keuangan', ke: `${d}/keuangan/cetak`, ket: 'BKU, kas, bank, pajak, kwitansi, upah, material' },
      ],
    },
  ]
}

function Ringkas({ proyek }: { proyek: Proyek }) {
  const q = useRingkasanProyek(proyek)
  const sel = (label: string, nilai: string | undefined) => (
    <div className="card space-y-1">
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{label}</p>
      <p className="font-semibold num text-sm">{nilai ?? '…'}</p>
    </div>
  )
  return (
    <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
      {sel('Nilai bantuan', formatRupiah(Number(proyek.nilai_bantuan)))}
      {sel('Realisasi pekerjaan', q.data && formatPersen(q.data.ring.progresFisik))}
      {sel('Realisasi dokumen', q.data && `${q.data.dok.persen}%`)}
      {sel('Saldo dana', q.data && formatRupiah(q.data.kas.saldo))}
    </div>
  )
}

export function HalamanMenuProyek() {
  const { id } = useParams()
  const q = useProyek(id)
  if (q.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat proyek" />
  if (q.isError || !q.data) {
    return <p className="list-row text-sm" role="alert">{(q.error as Error | null)?.message ?? 'Proyek tidak ditemukan.'}</p>
  }
  const { proyek } = q.data
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="text-lg font-semibold" style={{ overflowWrap: 'anywhere' }}>{proyek.nama_sekolah}</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            NPSN {proyek.npsn} · {proyek.jenjang}{proyek.kabupaten ? ` · ${proyek.kabupaten}` : ''}
          </p>
        </div>
        <Link to="/" className="btn btn-sm">Semua proyek</Link>
      </div>
      <Ringkas proyek={proyek} />
      <nav aria-label="Menu proyek" className="space-y-4">
        {daftarMenu(proyek).map((g) => (
          <div key={g.grup} className="space-y-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>{g.grup}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.menu.map((m) => (
                <Link key={m.ke} to={m.ke} className="list-row block space-y-1">
                  <span className="menu-judul block font-semibold">{m.judul}</span>
                  <span className="block text-xs" style={{ color: 'var(--text-secondary)' }}>{m.ket}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>
    </section>
  )
}
