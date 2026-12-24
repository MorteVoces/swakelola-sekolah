// Struktur tim dan rincian tugas tiap peran. Terbuka untuk semua anggota, supaya tiap orang tahu tugasnya sendiri.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy } from 'lucide-react'
import { useSesi } from '../../auth/useSesi'
import { GalatMuat } from '../../layout/GalatMuat'
import { useToast } from '../../layout/Toast'
import { JABATAN } from '../../lib/db-types'
import { useDaftarProyek } from '../proyek/api'
import { LABEL_JABATAN } from './akses-core'
import { useAnggotaKantor, usePenugasanSemua } from './api'
import { Avatar } from './Avatar'
import { ALUR, JOBDESK, LABEL_PERAN, strukturTim, teksPembagian, type Kursi, type Peran } from './jobdesk-core'
import { peranUtama } from './petugas-core'

export function HalamanTim() {
  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Tim dan tugas</h1>
        <p className="form-ket">Siapa mengerjakan apa, dan apa tugas Anda.</p>
      </div>
      <StrukturTim />
    </section>
  )
}

export function StrukturTim() {
  const { pengguna } = useSesi()
  const qA = useAnggotaKantor()
  const qT = usePenugasanSemua(!!pengguna)
  const qP = useDaftarProyek()
  const { tampilkan } = useToast()
  const [pilih, setPilih] = useState('')
  if (qA.isLoading || qT.isLoading || qP.isLoading) return <div className="card animate-pulse h-32" aria-label="Memuat struktur tim" />
  if (!pengguna || !qA.data || !qT.data || !qP.data) return <GalatMuat teks="Struktur tim tidak bisa dimuat." />

  const tl = pengguna.team_leader
  const sekolah = qP.data.filter((p) => !p.diarsipkan_pada)
  const berjalan = new Set(sekolah.map((p) => p.id))
  // Sekolah yang dipilih bisa saja baru diarsipkan
  const proyek = sekolah.find((p) => p.id === pilih)
  const kursi = strukturTim(qA.data, qT.data, berjalan, proyek?.id)
  const saya = sekolah.flatMap((p) => { const js = JABATAN.filter((j) => qT.data.some((t) => t.proyek_id === p.id && t.pengguna_id === pengguna.id && t.jabatan === j)); return js.length ? [{ p, js }] : [] })
  const utama = peranUtama(pengguna, qT.data)
  const peranSaya = new Set<Peran>(tl ? ['tl'] : saya.length ? saya.flatMap((s) => s.js) : utama ? [utama] : [])
  async function salin() {
    try { await navigator.clipboard.writeText(teksPembagian(proyek?.nama_sekolah ?? 'semua sekolah', kursi)); tampilkan({ teks: 'Pembagian tugas disalin. Tinggal tempel di grup.' }) }
    catch { tampilkan({ teks: 'Tidak bisa menyalin di peramban ini' }) }
  }
  const orang = (k: Kursi) => k.orang.map((o) => (
    <li key={o.id} className={`simpul simpul-orang${o.id === pengguna.id ? ' is-saya' : ''}`}>
      <Avatar id={o.id} nama={o.nama} />
      <span className="min-w-0"><span className="block font-medium" style={{ overflowWrap: 'anywhere' }}>{o.nama}{o.id === pengguna.id && ' (Anda)'}</span>
        {tl && !proyek && k.peran !== 'tl' && <span className="block form-ket">{o.sekolah ? `${o.sekolah} sekolah` : 'Belum ditugaskan'}</span>}</span>
    </li>
  ))
  const kosong = <li className="simpul simpul-kosong">Belum ada petugas</li>
  const [atas, ...cabang] = kursi
  return (
    <div className="space-y-4">
      {!tl && (
        <section className="card panel" aria-label="Tugas Anda">
          <div className="panel-kepala"><h2 className="font-semibold">Tugas Anda</h2></div>
          {saya.length > 0 ? (
            <ul className="space-y-2 p-3">{saya.map(({ p, js }) => (
              <li key={p.id} className="list-row flex flex-wrap items-center gap-2 text-sm"><span className="font-medium mr-auto">{p.nama_sekolah}</span>{js.map((j) => <span key={j} className="badge info">{LABEL_JABATAN[j]}</span>)}<Link to={`/proyek/${p.id}`} className="btn btn-sm" aria-label={`Buka ${p.nama_sekolah}`}>Buka</Link></li>
            ))}</ul>
          ) : <p className="panel-isi text-sm">{utama ? `Peran Anda ${LABEL_JABATAN[utama]}. Belum ada sekolah yang ditugaskan kepada Anda.` : 'Team Leader belum menentukan peran Anda.'}</p>}
        </section>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <div className="grow sm:grow-0 sm:w-72"><label className="label" htmlFor="st-sekolah">Sekolah</label>
          <select id="st-sekolah" className="input" value={proyek?.id ?? ''} onChange={(e) => setPilih(e.target.value)}><option value="">{tl ? 'Semua sekolah' : 'Semua sekolah Anda'}</option>{sekolah.map((p) => <option key={p.id} value={p.id}>{p.nama_sekolah}</option>)}</select></div>
        <button type="button" className="btn sm:ml-auto" onClick={() => void salin()}><Copy aria-hidden="true" /> Salin untuk grup</button>
      </div>
      <section className="card bagan" aria-label="Diagram organisasi">
        <div className="bagan-atas" role="group" aria-label={LABEL_PERAN[atas.peran]}>
          <p className="simpul simpul-peran">{LABEL_PERAN[atas.peran]}</p>
          <ul className="bagan-pimpinan">{atas.orang.length ? orang(atas) : kosong}</ul>
        </div>
        <div className="bagan-cabang">{cabang.map((k) => (
          <div key={k.peran} className="bagan-kolom" role="group" aria-label={LABEL_PERAN[k.peran]}>
            <p className="simpul simpul-peran">{LABEL_PERAN[k.peran]}</p>
            <ul className="bagan-orang">{k.orang.length ? orang(k) : kosong}</ul>
          </div>
        ))}</div>
      </section>
      <section className="space-y-3" aria-label="Rincian tugas">
        <h2 className="font-semibold">Rincian tugas</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{kursi.map(({ peran }) => (
          <article key={peran} className={`kartu-peran${peranSaya.has(peran) ? ' is-saya' : ''}`} aria-label={`Tugas ${LABEL_PERAN[peran]}`}>
            <header className="space-y-1">
              <p className="flex flex-wrap items-center gap-2"><strong>{LABEL_PERAN[peran]}</strong>{peranSaya.has(peran) && <span className="badge info">Peran Anda</span>}</p>
              <p className="form-ket">{JOBDESK[peran].ringkas}</p>
            </header>
            <ul className="daftar-tugas">{JOBDESK[peran].tugas.map((t) => <li key={t}>{t}</li>)}</ul>
            <p className="form-ket mt-auto">Hasil: {JOBDESK[peran].hasil}.</p>
          </article>
        ))}</div>
      </section>
      <section className="card panel" aria-label="Urutan kerja">
        <div className="panel-kepala"><h2 className="font-semibold">Urutan kerja</h2></div>
        <ol className="alur-setuju panel-isi">{ALUR.map((a) => <li key={a.teks}><span><strong>{LABEL_PERAN[a.peran]}</strong>: {a.teks}</span></li>)}</ol>
      </section>
    </div>
  )
}
