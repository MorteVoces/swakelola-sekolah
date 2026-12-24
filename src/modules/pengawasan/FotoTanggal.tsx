// Foto satu tanggal laporan: tampil di formulir harian dan cetak harian. Di formulir, foto bisa langsung dipotret,
// diunggah, atau diambil dari galeri tanpa pindah halaman.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { Foto, SumberFoto } from '../../lib/db-types'
import { Dialog } from '../../layout/Dialog'
import { formatTanggal } from '../../lib/format'
import { tambahKeAntrean } from './antrean-foto'
import { GambarLokal, useAntreanProyek } from './AntreanProyek'
import { useFoto, useUrlTanda } from './api-foto'
import { aturTanggalLaporan } from './api-galeri'
import { LABEL_TAHAP } from './foto-core'
import { pemakaianFoto, tanggalFoto } from './galeri-grup-core'
import { siapkanFoto } from './kompres'
import { PilihFile } from './PilihFile'

/** Tanggal lokal (zona perangkat) dari waktu ambil foto. */
export function tanggalLokal(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function useFotoTanggal(proyekId: string, tanggal: string, batas = 12) {
  const f = useFoto(proyekId)
  const semua = (f.data ?? []).filter((x) => tanggalFoto(x) === tanggal)
  const foto = semua.slice(0, batas)
  const url = useUrlTanda(foto.map((x) => x.path_thumb)).data
  return { foto, url, jumlah: semua.length }
}

const teksFoto = (x: Pick<Foto, 'tahap' | 'keterangan'>) => [LABEL_TAHAP[x.tahap], x.keterangan].filter(Boolean).join(' · ')
const Ubin = ({ src, alt }: { src: string | undefined; alt: string }) => (src
  ? <img src={src} alt={alt} className="aspect-square w-full rounded object-cover" />
  : <div className="aspect-square w-full rounded animate-pulse" style={{ background: 'var(--bg-hover)' }} />)

export interface PilihanItemFoto { id: string; menu_id: string; uraian: string }

export function FotoTanggal({ proyekId, tanggal, pengunggah, tanggalLaporan, item = [] }: {
  proyekId: string
  tanggal: string
  /** Id pengguna yang boleh menambah foto; kosong = hanya melihat. */
  pengunggah?: string
  /** Tanggal yang sudah punya laporan harian, untuk menandai foto yang sudah dipakai. */
  tanggalLaporan?: ReadonlySet<string>
  /** Pekerjaan yang bisa dipilih sebagai keterangan foto. */
  item?: PilihanItemFoto[]
}) {
  const { foto, url, jumlah } = useFotoTanggal(proyekId, tanggal, 60)
  return (
    <div className="space-y-3">
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{jumlah ? <><span className="num">{jumlah}</span> foto untuk tanggal ini.</> : 'Belum ada foto untuk tanggal ini.'}</p>
      {foto.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {foto.map((x) => <li key={x.id}><Ubin src={url?.get(x.path_thumb)} alt={teksFoto(x)} />{x.keterangan && <span className="block truncate text-xs" style={{ color: 'var(--text-secondary)' }}>{x.keterangan}</span>}</li>)}
        </ul>
      )}
      {pengunggah && <TambahFoto proyekId={proyekId} tanggal={tanggal} pengunggah={pengunggah} tanggalLaporan={tanggalLaporan ?? new Set()} item={item} />}
      <Link to={`/proyek/${proyekId}/galeri`} className="btn btn-sm btn-ghost">Atur di galeri</Link>
    </div>
  )
}

function TambahFoto({ proyekId, tanggal, pengunggah, tanggalLaporan, item }: {
  proyekId: string; tanggal: string; pengunggah: string; tanggalLaporan: ReadonlySet<string>; item: PilihanItemFoto[]
}) {
  const [itemId, setItemId] = useState('')
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string[]>([])
  const [pilihGaleri, setPilihGaleri] = useState(false)
  const antre = useAntreanProyek(proyekId).filter((a) => (a.tag.tanggal_laporan ?? tanggalLokal(a.meta.diambilPada ?? new Date(a.dibuat).toISOString())) === tanggal)

  async function unggah(files: File[], sumber: SumberFoto) {
    setProses(true); setGalat([])
    const gagal: string[] = []
    const it = item.find((i) => i.id === itemId)
    // Satu per satu supaya foto yang sudah siap tidak ikut hilang bila HP kehabisan memori
    for (const file of files) {
      try {
        await tambahKeAntrean(proyekId, await siapkanFoto(file), {
          menu_id: it?.menu_id ?? null, rab_item_id: it?.id ?? null, tahap: 'progres', arah: null, keterangan: it?.uraian ?? '', tanggal_laporan: tanggal,
        }, sumber, pengunggah)
      } catch (e) { gagal.push(e instanceof Error ? e.message : `Gagal memproses ${file.name}`) }
    }
    setGalat(gagal); setProses(false)
  }
  return (
    <>
      {antre.length > 0 && (
        <div className="space-y-1">
          <p className="badge info">{antre.length} foto sedang dikirim</p>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">{antre.map((a) => <li key={a.id}><GambarLokal id={a.id} alt={a.tag.keterangan || 'Foto sedang dikirim'} /></li>)}</ul>
        </div>
      )}
      {item.length > 0 && (
        <div>
          <label className="label" htmlFor="hr-foto-item">Foto pekerjaan</label>
          <select id="hr-foto-item" className="input" value={itemId} disabled={proses} onChange={(e) => setItemId(e.target.value)}>
            <option value="">Umum (tanpa pekerjaan)</option>
            {item.map((i) => <option key={i.id} value={i.id}>{i.uraian}</option>)}
          </select>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {proses ? <span className="btn" role="status">Memproses foto…</span> : (
          <>
            <PilihFile label="Kamera" sumber="kamera" onPilih={(f, s) => void unggah(f, s)} />
            <PilihFile label="Unggah" sumber="galeri" onPilih={(f, s) => void unggah(f, s)} />
            <button type="button" className="btn" onClick={() => setPilihGaleri(true)}>Dari galeri</button>
          </>
        )}
      </div>
      {galat.length > 0 && <ul role="alert">{galat.map((g, i) => <li key={i} className="field-error">{g}</li>)}</ul>}
      {pilihGaleri && <PilihDariGaleri proyekId={proyekId} tanggal={tanggal} tanggalLaporan={tanggalLaporan} onTutup={() => setPilihGaleri(false)} />}
    </>
  )
}

/** Foto galeri dari tanggal lain; yang belum dipakai ditaruh di atas. */
function PilihDariGaleri({ proyekId, tanggal, tanggalLaporan, onTutup }: { proyekId: string; tanggal: string; tanggalLaporan: ReadonlySet<string>; onTutup: () => void }) {
  const qc = useQueryClient()
  const [pilih, setPilih] = useState<ReadonlySet<string>>(new Set())
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const foto = (useFoto(proyekId).data ?? []).filter((f) => tanggalFoto(f) !== tanggal).map((f) => ({ f, pakai: pemakaianFoto(f, tanggalLaporan) }))
    .sort((a, b) => Number(!!a.pakai.length) - Number(!!b.pakai.length) || tanggalFoto(b.f).localeCompare(tanggalFoto(a.f))).slice(0, 60)
  const url = useUrlTanda(foto.map((x) => x.f.path_thumb)).data
  const pindah = foto.filter((x) => pilih.has(x.f.id) && x.pakai.some((p) => p.startsWith('Harian'))).length
  async function pakai() {
    setProses(true); setGalat(null)
    try { await aturTanggalLaporan([...pilih], tanggal); await qc.invalidateQueries({ queryKey: ['foto', proyekId] }); onTutup() }
    catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal memakai foto'); setProses(false) }
  }
  return (
    <Dialog judul={`Foto untuk laporan ${formatTanggal(tanggal)}`} onTutup={onTutup}>
      {!foto.length ? <p className="text-sm">Tidak ada foto lain di galeri.</p> : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 overflow-y-auto" style={{ maxHeight: '60vh' }}>
          {foto.map(({ f, pakai: dipakai }) => (
            <li key={f.id}>
              <button type="button" className={`ubin-pilih${pilih.has(f.id) ? ' is-active' : ''}`} aria-pressed={pilih.has(f.id)} aria-label={`Pakai foto ${teksFoto(f)}, ${dipakai.join(', ') || 'belum dipakai'}`}
                onClick={() => setPilih((s) => { const x = new Set(s); if (!x.delete(f.id)) x.add(f.id); return x })}>
                <Ubin src={url?.get(f.path_thumb)} alt="" />
                <span className="block truncate text-xs">{dipakai.join(', ') || 'Belum dipakai'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {pindah > 0 && <p className="badge warn" role="status">{pindah} foto akan pindah dari laporan tanggal lain ke tanggal ini.</p>}
      {galat && <p className="field-error" role="alert">{galat}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-primary" disabled={!pilih.size || proses} onClick={() => void pakai()}>{proses ? 'Menyimpan…' : `Pakai ${pilih.size || ''} foto`.replace('  ', ' ')}</button>
      </div>
    </Dialog>
  )
}
