// Panel cetak per peran ala RumpakaSupervisor: tab jenis laporan, periode, chip "Isi bundel PDF", pratinjau lembar langsung
// dengan centang "Ikut cetak" per lembar, lalu satu tombol Cetak PDF di halaman yang sama.
import { Fragment, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { GalatMuat } from '../../layout/GalatMuat'
import { useSesi } from '../../auth/useSesi'
import { formatTanggal } from '../../lib/format'
import { useIntip } from '../../layout/intip'
import { useCco } from '../cco/api-cco'
import { daftarTabCetak, dokumenTab, LABEL_TAB_CETAK, PERIODE_TAB, type TabCetak } from '../dokumen/cetak-core'
import { namaFileDokumen } from '../dokumen/nama-file'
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
  const [tanpaCetak, setTanpaCetak] = useState<Set<string>>(new Set())
  if (qP.isLoading || qG.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat laporan" />
  if (!qP.data || !qG.data) return <GalatMuat teks="Data tidak bisa dimuat." />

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
  const ikut = terpilih.filter((x) => !tanpaCetak.has(x))
  const ubahIkut = (path: string, ya: boolean) => { const s = new Set(tanpaCetak); if (ya) s.delete(path); else s.add(path); setTanpaCetak(s) }
  function cetakPdf() {
    const judulLama = document.title
    document.title = namaFileDokumen(`Bundel ${tab ? LABEL_TAB_CETAK[tab] : 'Dokumen'}`, p.nama_sekolah).replace(/\.pdf$/, '')
    window.print()
    document.title = judulLama
  }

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
            onClick={() => { setTab(t); setTanpaCetak(new Set()) }}>{LABEL_TAB_CETAK[t]}</button>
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

          <details open className="grup-form">
            <summary className="flex flex-wrap items-center gap-2 cursor-pointer">
              <span className="font-semibold">Isi bundel PDF</span>
              <span className="badge num">{terpilih.length}/{dok.length} dipilih</span>
              <span className="form-ket">Ketuk untuk melipat</span>
            </summary>
            <div role="group" aria-label="Isi bundel PDF" className="space-y-2 mt-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="form-ket mr-auto">Centang dokumen yang ikut di bundel; pratinjaunya langsung tampil di bawah.</span>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setLepas(new Set())}>Centang semua</button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setLepas(new Set(dok.map((d) => d.path)))}>Kosongkan</button>
              </div>
              {dok.length === 0 && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada dokumen untuk periode ini.</p>}
              <div className="flex flex-wrap gap-2">
                {dok.map((d) => (
                  <label key={d.path} className={`chip-pilih${lepas.has(d.path) ? '' : ' is-active'}`}>
                    <input type="checkbox" checked={!lepas.has(d.path)} onChange={(e) => ubahCentang(d.path, e.target.checked)} />
                    {d.label}
                  </label>
                ))}
              </div>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-2">
            {tab === 'perencanaan' && <TombolEksporRab proyekId={proyekId} jadwal={qG.data.jadwal} tanggalMulai={p.tanggal_mulai} durasiHari={p.durasi_hari} />}
            {tab === 'keuangan' && <Link to={`/proyek/${proyekId}/keuangan/cetak`} className="btn btn-sm btn-ghost">Kuitansi, bukti &amp; transport</Link>}
            {tab === 'keuangan' && <Link to={`/proyek/${proyekId}/pbj`} className="btn btn-sm btn-ghost">Dokumen PBJ</Link>}
            <button type="button" className="btn btn-primary ml-auto" disabled={!ikut.length} onClick={cetakPdf}>Cetak PDF</button>
          </div>
        </div>
      )}

      {tab && terpilih.length > 0 && (
        <>
          <div className="no-print card flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-auto num">{`${ikut.length} dari ${terpilih.length} lembar ikut dicetak`}</span>
            <button type="button" className="btn btn-sm btn-ghost" aria-label="Centang semua lembar" onClick={() => setTanpaCetak(new Set())}>Centang semua</button>
            <button type="button" className="btn btn-sm btn-ghost" aria-label="Lepas semua lembar" onClick={() => setTanpaCetak(new Set(terpilih))}>Lepas semua</button>
          </div>
          <div className="pratinjau-a4">
            <article className="halaman-a4 portrait">
              {terpilih.map((path, i) => {
                const d = dok.find((x) => x.path === path)!
                const ya = !tanpaCetak.has(path)
                return (
                  <Fragment key={path}>
                    <div className="no-print lembar-kepala flex flex-wrap items-center gap-2">
                      <span className="text-xs num">{`Lembar ${i + 1}/${terpilih.length}`}</span>
                      <span className="text-sm font-semibold mr-auto">{d.label}</span>
                      <Link to={`/proyek/${proyekId}/${d.path}`} className="btn btn-sm btn-ghost" aria-label={`Buka ${d.label}`}>Buka</Link>
                      <label className="inline-flex items-center gap-1 text-sm">
                        <input type="checkbox" aria-label={`Ikut cetak ${d.label}`} checked={ya} onChange={(e) => ubahIkut(path, e.target.checked)} /> Ikut cetak
                      </label>
                    </div>
                    <div className={ya ? 'lembar-cetak' : 'lembar-lewat no-print'}><IsiBundel proyekId={proyekId} path={[path]} /></div>
                  </Fragment>
                )
              })}
            </article>
          </div>
        </>
      )}
    </section>
  )
}
