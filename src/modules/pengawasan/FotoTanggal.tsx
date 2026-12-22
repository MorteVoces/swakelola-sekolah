// Foto galeri yang diambil pada satu tanggal: tampil di form laporan harian dan cetak harian.
import { Link } from 'react-router-dom'
import { useFoto, useUrlTanda } from './api-foto'
import { LABEL_TAHAP } from './foto-core'
import { tanggalFoto } from './galeri-grup-core'

/** Tanggal lokal (zona perangkat) dari waktu ambil foto. */
export function tanggalLokal(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function useFotoTanggal(proyekId: string, tanggal: string, batas = 12) {
  const f = useFoto(proyekId)
  const foto = (f.data ?? []).filter((x) => tanggalFoto(x) === tanggal).slice(0, batas)
  const url = useUrlTanda(foto.map((x) => x.path_thumb)).data
  return { foto, url }
}

export function FotoTanggal({ proyekId, tanggal }: { proyekId: string; tanggal: string }) {
  const { foto, url } = useFotoTanggal(proyekId, tanggal)
  return (
    <fieldset className="space-y-2">
      <legend className="label">Foto tanggal ini (dari galeri; pindahkan foto ke tanggal lain lewat galeri)</legend>
      {foto.length === 0 ? <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Belum ada foto yang diambil pada tanggal ini.</p> : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {foto.map((x) => {
            const label = [LABEL_TAHAP[x.tahap], x.keterangan].filter(Boolean).join(' · ')
            const src = url?.get(x.path_thumb)
            return <li key={x.id}>{src ? <img src={src} alt={label} className="aspect-square w-full rounded object-cover" /> : <div className="aspect-square w-full rounded animate-pulse" style={{ background: 'var(--bg-hover)' }} />}</li>
          })}
        </ul>
      )}
      <Link to={`/proyek/${proyekId}/galeri`} className="btn btn-sm">Tambah foto di galeri</Link>
    </fieldset>
  )
}
