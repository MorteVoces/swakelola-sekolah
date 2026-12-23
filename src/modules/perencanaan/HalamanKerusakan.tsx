// Analisis kerusakan & kondisi eksisting per ruang (menu RAB). Foto kondisi diambil dari galeri (tahap 0%).
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { GalatMuat } from '../../layout/GalatMuat'
import { useSesi } from '../../auth/useSesi'
import { bacaAngka } from '../../lib/angka-ketik'
import { useSimpanOtomatis } from '../../lib/useSimpanOtomatis'
import { StatusSimpanOtomatis } from '../../layout/StatusSimpan'
import type { RabMenu } from '../../lib/db-types'
import { useRab } from '../ahsp-rab/api-rab'
import { PilihSatuan } from '../ahsp-rab/PilihSatuan'
import { LABEL_KATEGORI } from '../ahsp-rab/rab-tabel-core'
import { hariIniIso } from '../pengawasan/ringkas'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { simpanKerusakan, useKerusakan, type IdentitasBangunan, type Kerusakan } from './api-kerusakan'
import { adaTahap2, KELAS_RUSAK, KOMPONEN_BAWAAN, klasifikasiKerusakan, PENGAMATAN_TAHAP1, rusakKomponen, tingkatKerusakan, validasiKomponen, type KomponenRusak } from './kerusakan-core'

const angka = (s: string) => bacaAngka(s).nilai ?? 0
const faktor = (f: number) => f.toFixed(2).replace('.', ',')

export function HalamanKerusakan() {
  const { id } = useParams()
  const proyekId = id!
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const boleh = bisa({ teamLeader: !!pengguna?.team_leader, jabatan }, 'kelola_rab') || !!pengguna?.team_leader
  const qR = useRab(proyekId)
  const qK = useKerusakan(proyekId)
  if (qR.isLoading || qK.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!qR.data) return <GalatMuat teks="RAB tidak bisa dimuat." />
  // Opsional: hanya ruang rehabilitasi (ruang lain yang terlanjur diisi tetap tampil supaya datanya tidak hilang dari pandangan).
  const menu = [...qR.data.menu].sort((a, b) => a.urutan - b.urutan).filter((m) => m.kategori === 'rehabilitasi' || qK.data?.some((k) => k.menu_id === m.id))
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Analisis kerusakan · {qR.data.proyek.nama_sekolah}</h1>
        <Link to={`/proyek/${proyekId}/cetak/kerusakan`} className="btn btn-sm btn-ghost">Cetak</Link>
        <Link to={`/proyek/${proyekId}`} className="btn btn-sm">Kembali ke proyek</Link>
      </div>
      <p className="form-ket">Digunakan untuk: menilai tingkat kerusakan tiap ruang rehabilitasi sebagai dasar RAB.</p>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        Formulir penilaian kerusakan bangunan (format PUPR) bersifat opsional, hanya untuk ruang rehabilitasi. Tahap 1 pengamatan visual, tahap 2 volume per tingkat kerusakan; tanpa tahap 2 isi % rusak langsung. Tingkat kerusakan = Σ bobot × % rusak. Foto kondisi diambil dari galeri bertag ruang dan tahap 0%.
      </p>
      {menu.length === 0 && (
        <div className="card space-y-2">
          <p className="text-sm font-semibold">Belum ada ruang rehabilitasi di RAB</p>
          <p className="text-sm">Analisis kerusakan diisi per ruang yang direhab. Tambahkan ruang berkategori Rehabilitasi di RAB (mis. Rehabilitasi · Ruang Kelas 1), lalu kembali ke halaman ini; ruang itu muncul sebagai formulir penilaian. Proyek bangun baru tidak memerlukan penilaian kerusakan.</p>
          <Link to={`/proyek/${proyekId}/rab`} className="btn btn-sm">Buka RAB</Link>
        </div>
      )}
      {menu.map((m) => <KartuRuang key={m.id} menu={m} proyekId={proyekId} awal={qK.data?.find((k) => k.menu_id === m.id)} boleh={boleh} />)}
    </section>
  )
}

function KartuRuang({ menu, proyekId, awal, boleh }: { menu: RabMenu; proyekId: string; awal?: Kerusakan; boleh: boolean }) {
  const qc = useQueryClient()
  const [k, setK] = useState<Kerusakan>(() => awal ?? { proyek_id: proyekId, menu_id: menu.id, tanggal_survei: hariIniIso(), kondisi_eksisting: '', komponen: KOMPONEN_BAWAAN })
  const [galat, setGalat] = useState<string[]>([])
  const [versi, setVersi] = useState(0)
  const [tahap2, setTahap2] = useState(() => (awal?.komponen ?? []).some((c) => (c.volume ?? 0) > 0))
  const idn = k.identitas ?? {}
  const ubahId = (x: Partial<IdentitasBangunan>) => setK((s) => ({ ...s, identitas: { ...s.identitas, ...x } }))
  const persen = tingkatKerusakan(k.komponen)
  const ubahK = (i: number, x: Partial<KomponenRusak>) => setK((s) => ({ ...s, komponen: s.komponen.map((c, n) => (n === i ? { ...c, ...x } : c)) }))
  const dis = !boleh
  const pid = `kr-${menu.id}`
  // Simpan otomatis bila isian sah; % rusak tersimpan = hasil hitung (tahap 2 / manual) supaya dokumen lama tetap terbaca.
  const otomatis = useSimpanOtomatis({
    nilai: k,
    valid: validasiKomponen(k.komponen).length === 0,
    label: `Analisis ${menu.nama}`,
    // Isian angka memakai defaultValue: versi baru memasang ulang isian supaya angka yang tampil ikut kembali.
    pulihkan: (v) => { setK(v); setVersi((x) => x + 1) },
    simpan: async (v) => {
      await simpanKerusakan({ ...v, komponen: v.komponen.map((c) => ({ ...c, rusak: rusakKomponen(c) })) })
      await qc.invalidateQueries({ queryKey: ['kerusakan', proyekId] })
    },
  })
  async function simpan() {
    const g = validasiKomponen(k.komponen)
    setGalat(g)
    if (g.length) return
    await otomatis.simpanSekarang()
  }
  const proses = otomatis.status === 'menyimpan'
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
      <div key={`id-${versi}`} className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <div><label className="label" htmlFor={`${pid}-nup`}>NUP (nomor urut perolehan)</label>
          <input id={`${pid}-nup`} className="input" aria-label={`NUP ${menu.nama}`} disabled={dis} value={idn.nup ?? ''} onChange={(e) => ubahId({ nup: e.target.value })} /></div>
        <div><label className="label" htmlFor={`${pid}-luas`}>Luas bangunan (m²)</label>
          <input id={`${pid}-luas`} className="input num" inputMode="decimal" aria-label={`Luas bangunan (m²) ${menu.nama}`} disabled={dis}
            defaultValue={idn.luas ? String(idn.luas).replace('.', ',') : ''} onChange={(e) => ubahId({ luas: bacaAngka(e.target.value).nilai ?? undefined })} /></div>
        <div><label className="label" htmlFor={`${pid}-lantai`}>Jumlah lantai</label>
          <input id={`${pid}-lantai`} className="input num" inputMode="numeric" aria-label={`Jumlah lantai ${menu.nama}`} disabled={dis}
            defaultValue={idn.jumlah_lantai ? String(idn.jumlah_lantai) : ''} onChange={(e) => ubahId({ jumlah_lantai: bacaAngka(e.target.value).nilai ?? undefined })} /></div>
        <div><label className="label" htmlFor={`${pid}-koord`}>Koordinat</label>
          <input id={`${pid}-koord`} className="input" aria-label={`Koordinat ${menu.nama}`} disabled={dis} placeholder="-6.59, 106.79" value={idn.koordinat ?? ''} onChange={(e) => ubahId({ koordinat: e.target.value })} /></div>
      </div>
      <label className="inline-flex items-center gap-2 text-sm">
        <input type="checkbox" checked={tahap2} disabled={dis} onChange={(e) => setTahap2(e.target.checked)} /> Isi tahap 2 (volume per tingkat kerusakan)
      </label>
      <datalist id={`${pid}-t1`}>{PENGAMATAN_TAHAP1.map((x) => <option key={x} value={x} />)}</datalist>
      <div key={`tb-${versi}`} className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: 'var(--bg-table-head)' }}>
              <th className="p-2 text-left">Komponen</th><th className="p-2 text-right">Bobot (%)</th><th className="p-2 text-left">Tahap 1 (pengamatan visual)</th>
              {tahap2 && <><th className="p-2">Sat</th><th className="p-2 text-right">Volume</th>{KELAS_RUSAK.map((x) => <th key={x.label} className="p-2 text-right" title={`faktor ${faktor(x.faktor)}`}>{x.label}<br /><span className="text-xs">{faktor(x.faktor)}</span></th>)}</>}
              <th className="p-2 text-right">Rusak (%)</th><th className="p-2 text-right">Nilai</th><th className="p-2 text-left">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {k.komponen.map((c, i) => {
              const r = rusakKomponen(c)
              const hitung = adaTahap2(c)
              return (
                <tr key={i} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                  <td className="p-1"><input aria-label={`Komponen ${i + 1} ${menu.nama}`} className="input" disabled={dis} value={c.nama} onChange={(e) => ubahK(i, { nama: e.target.value })} /></td>
                  <td className="p-1"><input aria-label={`Bobot ${c.nama} ${menu.nama}`} className="input num w-20" inputMode="decimal" disabled={dis} defaultValue={String(c.bobot).replace('.', ',')} onBlur={(e) => ubahK(i, { bobot: angka(e.target.value) })} /></td>
                  <td className="p-1"><input aria-label={`Tahap 1 ${c.nama} ${menu.nama}`} className="input" list={`${pid}-t1`} disabled={dis} value={c.tahap1 ?? ''} onChange={(e) => ubahK(i, { tahap1: e.target.value })} /></td>
                  {tahap2 && <>
                    <td className="p-1" style={{ minWidth: '5.5rem' }}><PilihSatuan jenis="pekerjaan" aria-label={`Satuan ${c.nama} ${menu.nama}`} disabled={dis} value={c.satuan ?? ''} onChange={(v) => ubahK(i, { satuan: v })} /></td>
                    <td className="p-1"><input aria-label={`Volume total ${c.nama} ${menu.nama}`} className="input num w-20" inputMode="decimal" disabled={dis}
                      defaultValue={c.volume ? String(c.volume).replace('.', ',') : ''} onChange={(e) => ubahK(i, { volume: angka(e.target.value) })} /></td>
                    {KELAS_RUSAK.map((x, n) => (
                      <td key={x.label} className="p-1"><input aria-label={`Volume ${x.label} ${c.nama} ${menu.nama}`} className="input num w-16" inputMode="decimal" disabled={dis}
                        defaultValue={c.kelas?.[n] ? String(c.kelas[n]).replace('.', ',') : ''}
                        onChange={(e) => { const kelas = Array.from({ length: KELAS_RUSAK.length }, (_, j) => c.kelas?.[j] ?? 0); kelas[n] = angka(e.target.value); ubahK(i, { kelas }) }} /></td>
                    ))}
                  </>}
                  <td className="p-1 num" data-testid={`rusak-${c.nama}`}>
                    {hitung ? r.toLocaleString('id-ID', { maximumFractionDigits: 2 })
                      : <input aria-label={`Rusak ${c.nama} ${menu.nama}`} className="input num w-20" inputMode="decimal" disabled={dis} defaultValue={String(c.rusak).replace('.', ',')} onBlur={(e) => ubahK(i, { rusak: angka(e.target.value) })} />}
                  </td>
                  <td className="p-2 num">{((c.bobot * r) / 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%</td>
                  <td className="p-1"><input aria-label={`Keterangan ${c.nama} ${menu.nama}`} className="input" disabled={dis} value={c.keterangan} onChange={(e) => ubahK(i, { keterangan: e.target.value })} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm">Tingkat kerusakan: <strong className="num">{persen.toLocaleString('id-ID')}%</strong> · {klasifikasiKerusakan(persen)}</p>
      {galat.length > 0 && <ul className="field-error" role="alert">{galat.map((g) => <li key={g}>{g}</li>)}</ul>}
      {boleh && (
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-primary btn-sm" disabled={proses} onClick={() => void simpan()}>{proses ? 'Menyimpan…' : 'Simpan analisis'}</button>
          {boleh && <StatusSimpanOtomatis status={otomatis.status} pesan={otomatis.pesan} />}
        </div>
      )}
    </article>
  )
}
