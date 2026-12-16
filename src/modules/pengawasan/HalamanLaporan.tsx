import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { formatTanggal } from '../../lib/format'
import { useProyek } from '../proyek/api'
import { tanggalSelesai } from '../proyek/proyek-core'
import { PanelDokumenSekolah } from '../dokumen-sekolah/PanelDokumenSekolah'
import { usePengawasan } from './api-pengawasan'
import { jumlahMinggu, mingguKe } from './progres-core'
import { hariIniIso } from './ringkas'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** Daftar bulan (YYYY-MM) dari tanggal mulai sampai selesai. */
export function daftarBulan(mulai: string, selesai: string): string[] {
  const hasil: string[] = []
  let [y, m] = mulai.split('-').map(Number)
  const [ys, ms] = selesai.split('-').map(Number)
  while (y < ys || (y === ys && m <= ms)) {
    hasil.push(`${y}-${String(m).padStart(2, '0')}`)
    m++
    if (m > 12) { m = 1; y++ }
  }
  return hasil
}

export function HalamanLaporan() {
  const { id } = useParams()
  const proyekId = id!
  const qP = useProyek(proyekId)
  const qG = usePengawasan(proyekId)
  const [minggu, setMinggu] = useState('')
  const [bulan, setBulan] = useState('')
  const [tanggal, setTanggal] = useState('')
  if (qP.isLoading || qG.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat laporan" />
  if (!qP.data || !qG.data) return <p className="list-row text-sm" role="alert">Data tidak bisa dimuat.</p>
  const p = qP.data.proyek
  const mulai = p.tanggal_mulai
  const n = jumlahMinggu(p.durasi_hari ?? 120)
  const sampai = mulai ? Math.min(n, Math.max(1, mingguKe(mulai, hariIniIso()))) : 0
  const bulanList = mulai ? daftarBulan(mulai, tanggalSelesai(mulai, p.durasi_hari ?? 120)) : []
  const harian = [...qG.data.harian].sort((a, b) => b.tanggal.localeCompare(a.tanggal))
  const pilihMinggu = minggu || String(sampai || 1)
  const pilihBulan = bulan || bulanList[0] || ''
  const pilihTanggal = tanggal || harian[0]?.tanggal || ''
  const dasar = `/proyek/${proyekId}/cetak`

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Dokumen proyek · {p.nama_sekolah}</h1>
        <Link to={`/proyek/${proyekId}`} className="btn btn-sm">Kembali ke proyek</Link>
      </div>
      {!mulai && <p className="list-row text-sm" role="status">Isi tanggal mulai proyek supaya laporan mingguan dan bulanan bisa dibuat.</p>}
      <PanelDokumenSekolah proyekId={proyekId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card space-y-2">
          <h2 className="font-semibold">Perencanaan</h2>
          <div className="flex flex-wrap gap-2">
            <Link to={`${dasar}/rab`} className="btn btn-sm">RAB</Link>
            <Link to={`${dasar}/boq`} className="btn btn-sm">BOQ</Link>
            <Link to={`${dasar}/rks`} className="btn btn-sm">RKS</Link>
            <Link to={`${dasar}/rpd`} className="btn btn-sm">RPD (penggunaan dana)</Link>
            <Link to={`${dasar}/rpd-mingguan`} className="btn btn-sm">Penarikan dana per minggu</Link>
            <Link to={`${dasar}/kerusakan`} className="btn btn-sm">Analisis kerusakan</Link>
            <Link to={`${dasar}/kebutuhan`} className="btn btn-sm">Kebutuhan material &amp; HOK</Link>
            <Link to={`${dasar}/papan-nama`} className="btn btn-sm">Papan nama</Link>
          </div>
          <h2 className="font-semibold">Keuangan dan PBJ</h2>
          <div className="flex flex-wrap gap-2">
            <Link to={`/proyek/${proyekId}/keuangan/cetak`} className="btn btn-sm">Buku &amp; laporan keuangan</Link>
            <Link to={`/proyek/${proyekId}/keuangan/cetak/lpj`} className="btn btn-sm">LPJ keuangan final</Link>
            <Link to={`/proyek/${proyekId}/pbj`} className="btn btn-sm">Dokumen PBJ</Link>
          </div>
        </div>
        <div className="card space-y-2">
          <h2 className="font-semibold">Awal pekerjaan</h2>
          <div className="flex flex-wrap gap-2">
            <Link to={`${dasar}/pendahuluan`} className="btn btn-sm">Laporan Pendahuluan 0% (pengawas)</Link>
            <Link to={`${dasar}/mc0`} className="btn btn-sm">BA MC 0%</Link>
            <Link to={`${dasar}/kurva-s`} className="btn btn-sm">Kurva S</Link>
          </div>
          <h2 className="font-semibold">Kemajuan dan akhir</h2>
          <div className="flex flex-wrap gap-2">
            <Link to={`${dasar}/kemajuan-50`} className="btn btn-sm">Laporan kemajuan 50% (pengawas)</Link>
            <Link to={`${dasar}/akhir-100`} className="btn btn-sm">Laporan akhir 100%</Link>
          </div>
        </div>
        <div className="card space-y-2">
          <h2 className="font-semibold">Laporan harian</h2>
          {harian.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada laporan harian.</p> : (
            <div className="flex flex-wrap items-end gap-2">
              <div className="grow">
                <label className="label" htmlFor="lp-tanggal">Tanggal</label>
                <select id="lp-tanggal" className="input" value={pilihTanggal} onChange={(e) => setTanggal(e.target.value)}>
                  {harian.map((h) => <option key={h.id} value={h.tanggal}>{formatTanggal(h.tanggal)}</option>)}
                </select>
              </div>
              <Link to={`${dasar}/harian/${pilihTanggal}`} className="btn btn-sm">Cetak harian</Link>
            </div>
          )}
        </div>
        {mulai && (
          <div className="card space-y-2">
            <h2 className="font-semibold">Laporan mingguan</h2>
            <div className="flex flex-wrap items-end gap-2">
              <div className="grow">
                <label className="label" htmlFor="lp-minggu">Minggu</label>
                <select id="lp-minggu" className="input" value={pilihMinggu} onChange={(e) => setMinggu(e.target.value)}>
                  {Array.from({ length: n }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Minggu ke-{m}</option>)}
                </select>
              </div>
              <Link to={`${dasar}/mingguan/${pilihMinggu}`} className="btn btn-sm">Versi P2SP</Link>
              <Link to={`${dasar}/mingguan/${pilihMinggu}/fasilitator`} className="btn btn-sm">Versi fasilitator</Link>
            </div>
          </div>
        )}
        {mulai && (
          <div className="card space-y-2">
            <h2 className="font-semibold">Laporan bulanan</h2>
            <div className="flex flex-wrap items-end gap-2">
              <div className="grow">
                <label className="label" htmlFor="lp-bulan">Bulan</label>
                <select id="lp-bulan" className="input" value={pilihBulan} onChange={(e) => setBulan(e.target.value)}>
                  {bulanList.map((b) => { const [y, m] = b.split('-').map(Number); return <option key={b} value={b}>{BULAN[m - 1]} {y}</option> })}
                </select>
              </div>
              <Link to={`${dasar}/bulanan/${pilihBulan}`} className="btn btn-sm">Cetak bulanan</Link>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
