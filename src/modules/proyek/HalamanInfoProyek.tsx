// Kop & info proyek: kop surat (logo, instansi, kontak), tanda tangan pejabat (opsional), tim, data sekolah & bantuan.
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSesi } from '../../auth/useSesi'
import { PERAN_PEJABAT, type PejabatProyek, type Proyek } from '../../lib/db-types'
import { PanelPenugasan } from '../tim/PanelPenugasan'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { GambarBerkas } from '../dokumen/GambarBerkas'
import { FormProyek } from './FormProyek'
import { keProyekInput, simpanProyek, useProyek } from './api'
import { gantiLogo, gantiTtd, simpanKop } from './api-berkas'
import { cekBerkasGambar, LABEL_PERAN, type ProyekInput } from './proyek-core'

const TERIMA = 'image/png,image/jpeg,image/webp'

/** Input berkas gambar dengan validasi di HP sebelum unggah; galat tampil di bawah field. */
function PilihGambar({ id, label, onPilih }: { id: string; label: string; onPilih: (f: File) => Promise<void> }) {
  const [galat, setGalat] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  return (
    <div className="space-y-1">
      <label className="label" htmlFor={id}>{label}</label>
      <input
        id={id} type="file" accept={TERIMA} className="input" disabled={proses}
        aria-describedby={galat ? `${id}-galat` : undefined}
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          const g = cekBerkasGambar(f)
          setGalat(g)
          if (g) return
          setProses(true)
          try { await onPilih(f) } catch (er) { setGalat(er instanceof Error ? er.message : 'Gagal mengunggah') } finally { setProses(false) }
        }}
      />
      {proses && <p className="text-xs" role="status">Mengunggah…</p>}
      {galat && <p id={`${id}-galat`} className="field-error">{galat}</p>}
    </div>
  )
}

function PanelKop({ proyek, bisaUbah, segarkan }: { proyek: Proyek; bisaUbah: boolean; segarkan: () => Promise<void> }) {
  const [k, setK] = useState({ kop_instansi: proyek.kop_instansi ?? '', telepon: proyek.telepon ?? '', email: proyek.email ?? '' })
  const [galat, setGalat] = useState<string | null>(null)
  const [pesan, setPesan] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  const simpan = async () => {
    setGalat(null); setPesan(null); setProses(true)
    try { await simpanKop(proyek.id, k); await segarkan(); setPesan('Kop tersimpan.') } catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal menyimpan') } finally { setProses(false) }
  }
  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold mr-auto">Kop surat</h2>
        <Link to={`/proyek/${proyek.id}/cetak/papan-nama`} className="btn btn-sm">Cetak papan nama</Link>
      </div>
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Dipakai di surat sekolah (mis. surat dana masuk) dan sebagai logo di kepala laporan.</p>
      <div className="flex flex-wrap items-start gap-4">
        <div className="space-y-2" style={{ minWidth: 220 }}>
          <div className="flex items-center justify-center" style={{ width: 96, height: 96, border: '1px dashed var(--border-subtle)', borderRadius: 'var(--radius-control)' }}>
            {proyek.logo_path ? <GambarBerkas path={proyek.logo_path} alt={`Logo ${proyek.nama_sekolah}`} className="max-w-full max-h-full" />
              : <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Belum ada logo</span>}
          </div>
          {bisaUbah && (
            <>
              <PilihGambar id="logo" label="Logo sekolah" onPilih={async (f) => { await gantiLogo(proyek.id, f, proyek.logo_path); await segarkan() }} />
              {proyek.logo_path && (
                <button type="button" className="btn btn-sm btn-ghost" onClick={async () => { await gantiLogo(proyek.id, null, proyek.logo_path); await segarkan() }}>Hapus logo</button>
              )}
            </>
          )}
        </div>
        <div className="grid gap-3 flex-1" style={{ minWidth: 260 }}>
          <div>
            <label className="label" htmlFor="kop-instansi">Instansi (satu baris per baris kop)</label>
            <textarea id="kop-instansi" className="input" rows={2} disabled={!bisaUbah} value={k.kop_instansi}
              placeholder={'PEMERINTAH KOTA BOGOR\nDINAS PENDIDIKAN'} onChange={(e) => setK({ ...k, kop_instansi: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="kop-telepon">Telepon</label>
              <input id="kop-telepon" className="input" inputMode="tel" disabled={!bisaUbah} value={k.telepon} onChange={(e) => setK({ ...k, telepon: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="kop-email">Email</label>
              <input id="kop-email" className="input" type="email" disabled={!bisaUbah} value={k.email} onChange={(e) => setK({ ...k, email: e.target.value })} />
            </div>
          </div>
          {bisaUbah && (
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-primary" disabled={proses} onClick={() => void simpan()}>{proses ? 'Menyimpan…' : 'Simpan kop'}</button>
              {pesan && <span className="text-xs" role="status">{pesan}</span>}
            </div>
          )}
          {galat && <p className="field-error" role="alert">{galat}</p>}
        </div>
      </div>
    </section>
  )
}

function PanelTtd({ proyekId, pejabat, bisaUbah, segarkan }: { proyekId: string; pejabat: PejabatProyek[]; bisaUbah: boolean; segarkan: () => Promise<void> }) {
  const terisi = PERAN_PEJABAT.map((peran) => pejabat.find((p) => p.peran === peran)).filter((p): p is PejabatProyek => !!p)
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">Tanda tangan pejabat (opsional)</h2>
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
        Bila diisi, gambar tanda tangan tampil di blok tanda tangan dokumen. Kosongkan untuk ditandatangani basah. PNG latar transparan paling rapi.
      </p>
      {terisi.length === 0 && <p className="text-sm">Isi nama pejabat di data proyek di bawah lebih dulu.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {terisi.map((p) => (
          <div key={p.peran} className="list-row space-y-2">
            <p className="text-sm"><span className="font-semibold">{LABEL_PERAN[p.peran]}</span> · {p.nama}</p>
            <div className="flex items-center justify-center" style={{ height: 64 }}>
              {p.ttd_path ? <GambarBerkas path={p.ttd_path} alt={`Tanda tangan ${p.nama}`} className="max-h-full" />
                : <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Tanpa tanda tangan digital</span>}
            </div>
            {bisaUbah && (
              <div className="flex flex-wrap items-end gap-2">
                <PilihGambar id={`ttd-${p.peran}`} label={`Tanda tangan ${LABEL_PERAN[p.peran]}`}
                  onPilih={async (f) => { await gantiTtd(proyekId, p.peran, f, p.ttd_path ?? null); await segarkan() }} />
                {p.ttd_path && (
                  <button type="button" className="btn btn-sm btn-ghost" onClick={async () => { await gantiTtd(proyekId, p.peran, null, p.ttd_path); await segarkan() }}>Hapus</button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

export function HalamanInfoProyek() {
  const { id } = useParams()
  const { pengguna } = useSesi()
  const qc = useQueryClient()
  const q = useProyek(id)
  const jabatan = useJabatan(id ?? '')
  const hak = { teamLeader: !!pengguna?.team_leader, jabatan }
  if (q.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat proyek" />
  if (q.isError || !q.data) {
    return <p className="list-row text-sm" role="alert">{(q.error as Error | null)?.message ?? 'Proyek tidak ditemukan.'}</p>
  }
  const { proyek, pejabat } = q.data
  const ubah = bisa(hak, 'ubah_proyek')
  const segarkan = async () => { await qc.invalidateQueries({ queryKey: ['proyek'] }) }
  const simpan = async (i: ProyekInput) => { await simpanProyek(i, proyek.id); await segarkan() }
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto" style={{ overflowWrap: 'anywhere' }}>Kop &amp; info proyek · {proyek.nama_sekolah}</h1>
        <Link to={`/proyek/${proyek.id}`} className="btn btn-sm">Kembali ke menu</Link>
      </div>
      <PanelKop key={proyek.diubah_pada} proyek={proyek} bisaUbah={ubah} segarkan={segarkan} />
      <PanelTtd proyekId={proyek.id} pejabat={pejabat} bisaUbah={ubah} segarkan={segarkan} />
      <PanelPenugasan proyekId={proyek.id} bisaUbah={bisa(hak, 'atur_penugasan')} />
      <FormProyek key={`f-${proyek.diubah_pada}`} awal={keProyekInput(proyek, pejabat)} bisaUbah={ubah} onSimpan={simpan} />
    </section>
  )
}
