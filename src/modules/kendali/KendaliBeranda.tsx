// Bagian atas beranda Team Leader: yang perlu diputuskan, proyek yang bermasalah beserta penanggung jawabnya, dan uang Team Leader.
import { Link } from 'react-router-dom'
import { JABATAN, type Jabatan, type Proyek } from '../../lib/db-types'
import { formatRupiah, formatTanggal } from '../../lib/format'
import { LABEL_JABATAN } from '../tim/akses-core'
import { hariIniIso } from '../pengawasan/ringkas'
import { useRencanaUang, useUangTl } from '../uang-tl/api-uang-tl'
import { hitungCashflow, rencanaTerbuka } from '../uang-tl/cashflow-core'
import { jumlahUang } from '../uang-tl/uang-tl-core'
import { PerluKeputusan } from './PerluKeputusan'

const TAMPIL = 5

export function KendaliBeranda({ proyek, tim, tanda, memuat, onSemua }: {
  proyek: Proyek[]
  tim: Map<string, { tim: Record<Jabatan, { id: string; nama: string }[]> }> | null
  tanda: Map<string, string[]>; memuat: boolean; onSemua: () => void
}) {
  const uang = useUangTl(true)
  const j = uang.data && jumlahUang(uang.data)
  const rencana = useRencanaUang(true).data
  const hariIni = hariIniIso()
  const terbuka = uang.data && rencana ? rencanaTerbuka(rencana, uang.data) : []
  const kurang = uang.data && terbuka.length ? hitungCashflow(uang.data, terbuka, hariIni).kurang : null
  const lewat = terbuka.filter((r) => r.tanggal < hariIni).length
  const masalah = proyek.filter((p) => tanda.get(p.id)?.length).sort((a, b) => tanda.get(b.id)!.length - tanda.get(a.id)!.length)
  return (
    <div className="grid gap-4 lg:grid-cols-2 items-start">
      <div className="space-y-4">
        <PerluKeputusan proyek={proyek} />
        <section className="card flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Keuangan Team Leader">
          <div className="mr-auto min-w-0">
            <h2 className="font-semibold">Keuangan Team Leader</h2>
            <p className="text-sm">{j ? <>Masuk <span className="num">{formatRupiah(j.masuk)}</span> · Keluar <span className="num">{formatRupiah(j.keluar)}</span> · Sisa <strong className="num">{formatRupiah(j.sisa)}</strong></> : uang.isError ? 'Tidak bisa dimuat.' : 'Memuat…'}</p>
          </div>
          {(kurang || lewat > 0) && (
            <ul className="flex flex-wrap gap-1 w-full" aria-label="Peringatan cashflow">
              {kurang && <li><Link to="/keuangan?tab=cashflow"><span className="badge bad">Uang kurang mulai {formatTanggal(kurang.sejak)}</span></Link></li>}
              {lewat > 0 && <li><Link to="/keuangan?tab=cashflow"><span className="badge warn">{lewat} rencana lewat tanggal</span></Link></li>}
            </ul>
          )}
          <div className="flex flex-wrap gap-2 w-full">
            <Link to="/keuangan?catat=masuk" className="btn btn-sm">Uang masuk</Link>
            <Link to="/keuangan?catat=keluar" className="btn btn-sm">Uang keluar</Link>
            <Link to="/keuangan" className="btn btn-sm btn-ghost">Buka keuangan</Link>
          </div>
        </section>
      </div>
      <section className="card panel" aria-label="Proyek bermasalah">
        <div className="panel-kepala"><h2 className="font-semibold mr-auto">Proyek bermasalah</h2>{masalah.length > 0 && <span className="badge warn">{masalah.length} proyek</span>}</div>
        {masalah.length === 0 ? <p className="panel-isi text-sm" role="status" style={{ color: 'var(--text-secondary)' }}>{memuat ? 'Memuat…' : 'Tidak ada proyek yang bermasalah.'}</p> : (
          <ul className="space-y-2 p-3">
            {masalah.slice(0, TAMPIL).map((p) => {
              const t = tim?.get(p.id)?.tim
              const orang = t ? JABATAN.filter((x) => t[x].length).map((x) => `${LABEL_JABATAN[x]}: ${t[x].map((o) => o.nama).join(', ')}`) : []
              return (
                <li key={p.id} className="list-row space-y-1">
                  <Link to={`/proyek/${p.id}`} className="font-semibold text-sm underline">{p.nama_sekolah}</Link>
                  <ul className="flex flex-wrap gap-1" aria-label={`Masalah ${p.nama_sekolah}`}>{tanda.get(p.id)!.map((x) => <li key={x}><span className="badge warn">{x}</span></li>)}</ul>
                  {orang.length > 0 && <p className="form-ket">{orang.join(' · ')}</p>}
                </li>
              )
            })}
          </ul>
        )}
        <div className="panel-kaki">
          {masalah.length > TAMPIL && <button type="button" className="btn btn-sm" onClick={onSemua}>Lihat {masalah.length} proyek</button>}
          <Link to="/anggota" className="btn btn-sm">Atur tim</Link>
        </div>
      </section>
    </div>
  )
}
