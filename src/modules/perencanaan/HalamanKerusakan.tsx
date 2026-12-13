// Analisis kerusakan & kondisi eksisting per ruang (menu RAB). Foto kondisi diambil dari galeri (tahap 0%).
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useSesi } from '../../auth/useSesi'
import type { RabMenu } from '../../lib/db-types'
import { useRab } from '../ahsp-rab/api-rab'
import { LABEL_KATEGORI } from '../ahsp-rab/HalamanRab'
import { hariIniIso } from '../pengawasan/ringkas'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { simpanKerusakan, useKerusakan, type Kerusakan } from './api-kerusakan'
import { KOMPONEN_BAWAAN, klasifikasiKerusakan, tingkatKerusakan, validasiKomponen, type KomponenRusak } from './kerusakan-core'

const angka = (s: string) => { const n = Number(s.replace(',', '.')); return Number.isFinite(n) ? n : 0 }

export function HalamanKerusakan() {
  const { id } = useParams()
  const proyekId = id!
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const boleh = bisa({ teamLeader: !!pengguna?.team_leader, jabatan }, 'kelola_rab') || !!pengguna?.team_leader
  const qR = useRab(proyekId)
  const qK = useKerusakan(proyekId)
  if (qR.isLoading || qK.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!qR.data) return <p className="list-row text-sm" role="alert">RAB tidak bisa dimuat.</p>
  const menu = [...qR.data.menu].sort((a, b) => a.urutan - b.urutan)
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Analisis kerusakan · {qR.data.proyek.nama_sekolah}</h1>
        <Link to={`/proyek/${proyekId}/cetak/kerusakan`} className="btn btn-sm btn-ghost">Cetak</Link>
        <Link to={`/proyek/${proyekId}`} className="btn btn-sm">Kembali ke proyek</Link>
      </div>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        Isi kondisi eksisting dan persentase kerusakan tiap komponen per ruang. Tingkat kerusakan = Σ bobot × % rusak. Foto kondisi diambil dari galeri yang diberi tag ruang dan tahap 0%.
      </p>
      {menu.length === 0 && <p className="card text-sm">Tambahkan menu/ruang di RAB dulu.</p>}
      {menu.map((m) => <KartuRuang key={m.id} menu={m} proyekId={proyekId} awal={qK.data?.find((k) => k.menu_id === m.id)} boleh={boleh} />)}
    </section>
  )
}

function KartuRuang({ menu, proyekId, awal, boleh }: { menu: RabMenu; proyekId: string; awal?: Kerusakan; boleh: boolean }) {
  const qc = useQueryClient()
  const [k, setK] = useState<Kerusakan>(() => awal ?? { proyek_id: proyekId, menu_id: menu.id, tanggal_survei: hariIniIso(), kondisi_eksisting: '', komponen: KOMPONEN_BAWAAN })
  const [galat, setGalat] = useState<string[]>([])
  const [pesan, setPesan] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  const persen = tingkatKerusakan(k.komponen)
  const ubahK = (i: number, x: Partial<KomponenRusak>) => setK((s) => ({ ...s, komponen: s.komponen.map((c, n) => (n === i ? { ...c, ...x } : c)) }))
  const dis = !boleh
  const pid = `kr-${menu.id}`
  async function simpan() {
    const g = validasiKomponen(k.komponen)
    setGalat(g); setPesan(null)
    if (g.length) return
    setProses(true)
    try {
      await simpanKerusakan(k)
      await qc.invalidateQueries({ queryKey: ['kerusakan', proyekId] })
      setPesan('Tersimpan.')
    } catch (e) {
      setGalat([e instanceof Error ? e.message : 'Gagal menyimpan'])
    } finally {
      setProses(false)
    }
  }
  return (
    <article className="card space-y-3" aria-label={`Analisis ${menu.nama}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold mr-auto">{LABEL_KATEGORI[menu.kategori]} · {menu.nama}</h2>
        {awal ? <span className={`badge ${persen > 45 ? 'bad' : persen > 30 ? 'warn' : 'ok'} num`}>{persen.toLocaleString('id-ID')}% · {klasifikasiKerusakan(persen)}</span>
          : <span className="badge">Belum disurvei</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className="label" htmlFor={`${pid}-tgl`}>Tanggal survei</label>
          <input id={`${pid}-tgl`} type="date" className="input" disabled={dis} value={k.tanggal_survei} onChange={(e) => setK({ ...k, tanggal_survei: e.target.value })} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor={`${pid}-kondisi`}>Kondisi eksisting</label>
          <textarea id={`${pid}-kondisi`} className="input" rows={2} disabled={dis} value={k.kondisi_eksisting} onChange={(e) => setK({ ...k, kondisi_eksisting: e.target.value })} /></div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr style={{ background: 'var(--bg-table-head)' }}><th className="p-2 text-left">Komponen</th><th className="p-2 text-right">Bobot (%)</th><th className="p-2 text-right">Rusak (%)</th><th className="p-2 text-right">Nilai</th><th className="p-2 text-left">Keterangan</th></tr></thead>
          <tbody>
            {k.komponen.map((c, i) => (
              <tr key={i} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <td className="p-1"><input aria-label={`Komponen ${i + 1} ${menu.nama}`} className="input" disabled={dis} value={c.nama} onChange={(e) => ubahK(i, { nama: e.target.value })} /></td>
                <td className="p-1"><input aria-label={`Bobot ${c.nama} ${menu.nama}`} className="input num w-20" inputMode="decimal" disabled={dis} defaultValue={String(c.bobot).replace('.', ',')} onBlur={(e) => ubahK(i, { bobot: angka(e.target.value) })} /></td>
                <td className="p-1"><input aria-label={`Rusak ${c.nama} ${menu.nama}`} className="input num w-20" inputMode="decimal" disabled={dis} defaultValue={String(c.rusak).replace('.', ',')} onBlur={(e) => ubahK(i, { rusak: angka(e.target.value) })} /></td>
                <td className="p-2 num">{((c.bobot * c.rusak) / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%</td>
                <td className="p-1"><input aria-label={`Keterangan ${c.nama} ${menu.nama}`} className="input" disabled={dis} value={c.keterangan} onChange={(e) => ubahK(i, { keterangan: e.target.value })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm">Tingkat kerusakan: <strong className="num">{persen.toLocaleString('id-ID')}%</strong> · {klasifikasiKerusakan(persen)}</p>
      {galat.length > 0 && <ul className="field-error" role="alert">{galat.map((g) => <li key={g}>{g}</li>)}</ul>}
      {boleh && (
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-primary btn-sm" disabled={proses} onClick={() => void simpan()}>{proses ? 'Menyimpan…' : 'Simpan analisis'}</button>
          {pesan && <span className="text-xs" role="status">{pesan}</span>}
        </div>
      )}
    </article>
  )
}
