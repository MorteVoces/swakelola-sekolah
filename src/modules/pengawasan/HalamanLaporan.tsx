// Panel cetak per peran ala RumpakaSupervisor: tab jenis laporan, periode, centang "Isi bundel PDF", pratinjau langsung.
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSesi } from '../../auth/useSesi'
import { formatTanggal } from '../../lib/format'
import { useIntip } from '../../layout/intip'
import { useCco } from '../cco/api-cco'
import { daftarTabCetak, dokumenTab, LABEL_TAB_CETAK, PERIODE_TAB, urlBundel, type TabCetak } from '../dokumen/cetak-core'
import { IsiBundel } from '../dokumen/HalamanBundel'
import { PanelDokumenSekolah } from '../dokumen-sekolah/PanelDokumenSekolah'
import { useKerusakan } from '../perencanaan/api-kerusakan'
import { useProyek } from '../proyek/api'
import { tanggalSelesai } from '../proyek/proyek-core'
import { useJabatan } from '../tim/useJabatan'
import { TombolEksporRab } from '../ahsp-rab/TombolEksporRab'
import { usePengawasan } from './api-pengawasan'
import { daftarBulan, jumlahMinggu, mingguKe } from './progres-core'
import { hariIniIso } from './ringkas'

export { daftarBulan } from './progres-core'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const namaBulan = (b: string) => { const [y, m] = b.split('-').map(Number); return `${BULAN[m - 1]} ${y}` }

export function HalamanLaporan() {
  const { id } = useParams()
  const proyekId = id!
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const [intip] = useIntip()
  const qP = useProyek(proyekId)
  const qG = usePengawasan(proyekId)
  const qC = useCco(proyekId)
  const qK = useKerusakan(proyekId)
  const [tabPilih, setTab] = useState<TabCetak | null>(null)
  const [minggu, setMinggu] = useState('')
  const [bulan, setBulan] = useState('')
  const [tanggal, setTanggal] = useState('')
  const [lepas, setLepas] = useState<Set<string>>(new Set())
  const [pratinjau, setPratinjau] = useState(false)
  if (qP.isLoading || qG.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat laporan" />
  if (!qP.data || !qG.data) return <p className="list-row text-sm" role="alert">Data tidak bisa dimuat.</p>

  const p = qP.data.proyek
  const tabs = daftarTabCetak({ teamLeader: !!pengguna?.team_leader, jabatan, intip })
  const tab = tabPilih && tabs.includes(tabPilih) ? tabPilih : tabs[0]
  const mulai = p.tanggal_mulai
  const n = jumlahMinggu(p.durasi_hari ?? 120)
  const sampai = mulai ? Math.min(n, Math.max(1, mingguKe(mulai, hariIniIso()))) : 0
  const bulanList = mulai ? daftarBulan(mulai, tanggalSelesai(mulai, p.durasi_hari ?? 120)) : []
  const harian = [...qG.data.harian].sort((a, b) => b.tanggal.localeCompare(a.tanggal))
  const periode = {
    tanggal: tanggal || harian[0]?.tanggal || '',
    minggu: mulai ? Number(minggu || sampai || 1) : 0,
    bulan: bulan || bulanList[0] || '',
    cco: (qC.data?.cco ?? []).map((c) => ({ id: c.id, nomor: c.nomor, status: c.status })),
  }
  const dok = tab ? dokumenTab(tab, periode, { kerusakan: (qK.data?.length ?? 0) > 0 }) : []
  const terpilih = dok.filter((d) => !lepas.has(d.path)).map((d) => d.path)
  const jenisPeriode = tab ? PERIODE_TAB[tab] : undefined
  const ubahCentang = (path: string, ya: boolean) => { const s = new Set(lepas); if (ya) s.delete(path); else s.add(path); setLepas(s) }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Cetak dokumen · {p.nama_sekolah}</h1>
        <Link to={`/proyek/${proyekId}`} className="btn btn-sm">Kembali ke proyek</Link>
      </div>
      {!tabs.length && <p className="list-row text-sm" role="status">Anda belum ditugaskan di proyek ini. Nyalakan "Intip pekerjaan peran lain" untuk melihat dokumen.</p>}
      <div role="tablist" aria-label="Jenis laporan" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} className={`seg-btn${tab === t ? ' is-active' : ''}`}
            onClick={() => { setTab(t); setPratinjau(false) }}>{LABEL_TAB_CETAK[t]}</button>
        ))}
      </div>

      {tab === 'surat' && <PanelDokumenSekolah proyekId={proyekId} />}

      {tab && (
        <div className="card space-y-3">
          {jenisPeriode === 'tanggal' && (harian.length === 0
            ? <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada laporan harian.</p>
            : (
              <div className="max-w-xs"><label className="label" htmlFor="lp-tanggal">Tanggal</label>
                <select id="lp-tanggal" className="input" value={periode.tanggal} onChange={(e) => setTanggal(e.target.value)}>
                  {harian.map((h) => <option key={h.id} value={h.tanggal}>{formatTanggal(h.tanggal)}</option>)}
                </select></div>
            ))}
          {jenisPeriode === 'minggu' && (mulai ? (
            <div className="max-w-xs"><label className="label" htmlFor="lp-minggu">Minggu</label>
              <select id="lp-minggu" className="input" value={periode.minggu} onChange={(e) => setMinggu(e.target.value)}>
                {Array.from({ length: n }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Minggu ke-{m}</option>)}
              </select></div>
          ) : <p className="text-sm" role="status">Isi tanggal mulai proyek supaya laporan mingguan bisa dibuat.</p>)}
          {jenisPeriode === 'bulan' && (mulai ? (
            <div className="max-w-xs"><label className="label" htmlFor="lp-bulan">Bulan</label>
              <select id="lp-bulan" className="input" value={periode.bulan} onChange={(e) => setBulan(e.target.value)}>
                {bulanList.map((b) => <option key={b} value={b}>{namaBulan(b)}</option>)}
              </select></div>
          ) : <p className="text-sm" role="status">Isi tanggal mulai proyek supaya laporan bulanan bisa dibuat.</p>)}

          <fieldset role="group" aria-label="Isi bundel PDF" className="space-y-1">
            <legend className="text-sm font-semibold mb-1">Isi bundel PDF</legend>
            {dok.length === 0 && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada dokumen untuk periode ini.</p>}
            {dok.map((d) => (
              <div key={d.path} className="list-row flex items-center gap-2 text-sm">
                <label className="flex items-center gap-2 mr-auto cursor-pointer">
                  <input type="checkbox" checked={!lepas.has(d.path)} onChange={(e) => ubahCentang(d.path, e.target.checked)} />
                  {d.label}
                </label>
                <Link to={`/proyek/${proyekId}/${d.path}`} className="btn btn-sm btn-ghost" aria-label={`Buka ${d.label}`}>Buka</Link>
              </div>
            ))}
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            {terpilih.length > 0
              ? <Link to={urlBundel(proyekId, LABEL_TAB_CETAK[tab], terpilih)} className="btn btn-primary">Cetak bundel ({terpilih.length} dokumen)</Link>
              : <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Centang minimal satu dokumen.</span>}
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={pratinjau} onChange={(e) => setPratinjau(e.target.checked)} /> Pratinjau langsung
            </label>
            {tab === 'perencanaan' && <TombolEksporRab proyekId={proyekId} jadwal={qG.data.jadwal} tanggalMulai={p.tanggal_mulai} durasiHari={p.durasi_hari} />}
            {tab === 'keuangan' && <Link to={`/proyek/${proyekId}/keuangan/cetak`} className="btn btn-sm btn-ghost">Kuitansi, bukti &amp; transport</Link>}
            {tab === 'keuangan' && <Link to={`/proyek/${proyekId}/pbj`} className="btn btn-sm btn-ghost">Dokumen PBJ</Link>}
          </div>
        </div>
      )}

      {tab && pratinjau && (
        <div className="pratinjau-a4">
          <article className="halaman-a4 portrait"><IsiBundel proyekId={proyekId} path={terpilih} /></article>
        </div>
      )}
    </section>
  )
}
