// Daftar proyek ala RumpakaSupervisor "Daftar Proyek Pengawasan": satu kartu besar berisi judul, angka portofolio,
// pencarian & saringan, lalu kartu proyek.
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useSesi } from '../../auth/useSesi'
import { formatRupiah } from '../../lib/format'
import { KartuRingkasanProyek, useRingkasanSemua } from '../dashboard/RingkasanProyek'
import { KartuStorage } from '../pengawasan/KartuStorage'
import { GrafikBatang } from '../../lib/GrafikBatang'
import { formatPersen, hariIniIso } from '../pengawasan/ringkas'
import { useDaftarProyek } from './api'
import { SekolahSaya } from './SekolahSaya'
import { usePenugasanSaya } from '../tim/useJabatan'
import { bolehBuatProyek } from '../tim/akses-core'

function Angka({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <div className="card space-y-1.5">
      <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>{judul}</p>
      {children}
    </div>
  )
}

export function DaftarProyek() {
  const { pengguna } = useSesi()
  const q = useDaftarProyek()
  const tl = !!pengguna?.team_leader
  const semua = q.data ?? []
  const ringkas = useRingkasanSemua(semua)
  const penugasan = usePenugasanSaya()
  const bolehBuat = bolehBuatProyek(tl, penugasan)
  const diawasi = tl ? [] : semua.filter((p) => penugasan.get(p.id)?.includes('pengawas'))
  const [cari, setCari] = useState('')
  const [saring, setSaring] = useState('semua')

  const siap = [...ringkas.values()]
  const rata = siap.length ? Math.round((siap.reduce((s, h) => s + h.ring.progresFisik, 0) / siap.length) * 100) / 100 : 0
  const perhatian = siap.filter((h) => h.peringatan.length > 0).length
  const kata = cari.trim().toLowerCase()
  const tampil = semua.filter((p) => {
    if (kata && ![p.nama_sekolah, p.npsn, p.kabupaten ?? ''].some((x) => x.toLowerCase().includes(kata))) return false
    if (saring === 'perhatian') return (ringkas.get(p.id)?.peringatan.length ?? 0) > 0
    if (saring !== 'semua') return p.jenjang === saring
    return true
  })
  const jenjang = [...new Set(semua.map((p) => p.jenjang))]

  return (
    <section className="card space-y-4 sm:p-6">
      <div className="flex flex-wrap items-start gap-3 pb-4" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="mr-auto min-w-0">
          <h1 className="text-xl font-semibold">Daftar proyek revitalisasi</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Klik kartu proyek untuk membuka ruang kerja{bolehBuat ? ', atau tambah proyek baru' : ''}.</p>
        </div>
        {bolehBuat && <Link to="/proyek/baru" className="btn btn-primary"><Plus aria-hidden="true" /> Proyek baru</Link>}
      </div>

      {diawasi.length > 0 && <SekolahSaya proyek={diawasi} ringkas={ringkas} hariIni={hariIniIso()} />}

      {semua.length > 0 && (
        <div className="grid gap-3 sm:gap-4 grid-cols-2 xl:grid-cols-4">
          <Angka judul="Total paket proyek"><p className="num font-semibold text-left angka-sedang">{semua.length} proyek</p></Angka>
          <Angka judul="Total nilai kontrak"><p className="num font-semibold text-left angka-sedang">{formatRupiah(semua.reduce((s, p) => s + Number(p.nilai_bantuan), 0))}</p></Angka>
          <Angka judul="Rata-rata realisasi fisik"><p className="num font-semibold text-left angka-sedang" style={{ color: 'var(--accent-primary)' }}>{formatPersen(rata)}</p></Angka>
          <Angka judul="Status portofolio">
            <span className={`badge ${perhatian ? 'warn' : 'ok'}`}>{perhatian ? `${perhatian} perlu perhatian` : 'Semua terpantau'}</span>
          </Angka>
        </div>
      )}
      {siap.length > 0 && (() => {
        const ada = semua.filter((p) => ringkas.has(p.id))
        return (
          <div className="card space-y-2">
            <h2 className="font-semibold">Realisasi pekerjaan per proyek</h2>
            <GrafikBatang judul="Realisasi pekerjaan per proyek" maks={100} kategori={ada.map((p) => p.nama_sekolah)} format={formatPersen}
              ke={(i) => `/proyek/${ada[i].id}`}
              seri={[
                { nama: 'Rencana', nilai: ada.map((p) => ringkas.get(p.id)!.ring.rencanaSekarang ?? 0), warna: 'kedua' },
                { nama: 'Realisasi', nilai: ada.map((p) => ringkas.get(p.id)!.ring.progresFisik), warna: 'utama' },
              ]} />
          </div>
        )
      })()}
      <KartuStorage />

      {semua.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
          <input aria-label="Cari proyek" className="input" placeholder="Cari nama sekolah, NPSN, atau kabupaten" value={cari} onChange={(e) => setCari(e.target.value)} />
          <select aria-label="Saring proyek" className="input" value={saring} onChange={(e) => setSaring(e.target.value)}>
            <option value="semua">Semua proyek</option>
            <option value="perhatian">Perlu perhatian</option>
            {jenjang.map((j) => <option key={j} value={j}>Jenjang {j}</option>)}
          </select>
        </div>
      )}

      {q.isLoading && <div className="card animate-pulse h-20" aria-label="Memuat daftar proyek" />}
      {q.isError && (
        <div className="list-row text-sm space-y-2" role="alert">
          <p>Gagal memuat proyek: {(q.error as Error).message}</p>
          <button type="button" className="btn btn-sm" onClick={() => void q.refetch()}>Coba lagi</button>
        </div>
      )}
      {q.data && q.data.length === 0 && (
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {tl ? 'Belum ada proyek. Buat proyek pertama untuk mulai.' : 'Belum ada proyek yang ditugaskan kepada Anda.'}
        </p>
      )}
      {saring === 'perhatian' && ringkas.size < semua.length
        ? <p className="text-sm" role="status" style={{ color: 'var(--text-secondary)' }}>Memuat ringkasan proyek…</p>
        : semua.length > 0 && tampil.length === 0 && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Tidak ada proyek yang cocok.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tampil.map((p) => <KartuRingkasanProyek key={p.id} proyek={p} />)}
      </div>
    </section>
  )
}
