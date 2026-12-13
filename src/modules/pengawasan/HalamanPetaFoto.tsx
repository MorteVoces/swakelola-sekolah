// Peta lokasi foto proyek dari GPS kamera. Dimuat terpisah (lazy) supaya Leaflet tidak membebani halaman lain.
import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { formatTanggal } from '../../lib/format'
import { useRab } from '../ahsp-rab/api-rab'
import { useFoto, useUrlTanda } from './api-foto'
import { LABEL_TAHAP } from './foto-core'
import { titikFoto } from './foto-peta'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export default function HalamanPetaFoto() {
  const proyekId = useParams().id!
  const rab = useRab(proyekId).data
  const qF = useFoto(proyekId)
  const { titik, batas, tanpaLokasi } = titikFoto(qF.data ?? [])
  const url = useUrlTanda(titik.map((t) => t.path_thumb)).data
  const wadah = useRef<HTMLDivElement>(null)
  const peta = useRef<L.Map | null>(null)
  const namaMenu = new Map((rab?.menu ?? []).map((m) => [m.id, m.nama]))

  useEffect(() => {
    if (!wadah.current || !batas) return
    const m = peta.current ?? L.map(wadah.current, { scrollWheelZoom: false })
    peta.current = m
    m.eachLayer((l) => m.removeLayer(l))
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m)
    for (const t of titik) {
      const label = [LABEL_TAHAP[t.tahap], t.menu_id ? namaMenu.get(t.menu_id) : null, t.keterangan || null].filter(Boolean).join(' · ')
      const src = url?.get(t.path_thumb)
      L.circleMarker([t.lat, t.lng], { radius: 7, weight: 2, color: 'currentColor', fillOpacity: 0.7 })
        .bindPopup(`${src ? `<img src="${esc(src)}" alt="${esc(label)}" style="width:160px;display:block;margin-bottom:4px"/>` : ''}<strong>${esc(label)}</strong>${t.diambil_pada ? `<br/>${esc(formatTanggal(String(t.diambil_pada).slice(0, 10)))}` : ''}`)
        .addTo(m)
    }
    m.fitBounds(batas, { padding: [24, 24], maxZoom: 19 })
  }, [titik, batas, url, namaMenu])

  useEffect(() => () => { peta.current?.remove(); peta.current = null }, [])

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Peta foto · {rab?.proyek.nama_sekolah ?? ''}</h1>
        <Link to={`/proyek/${proyekId}/galeri`} className="btn btn-sm">Kembali ke galeri</Link>
      </div>
      {qF.isLoading ? <div className="card h-40 animate-pulse" aria-label="Memuat foto" /> : !batas ? (
        <p className="card text-sm">Belum ada foto dengan lokasi GPS. Foto dari kamera HP dengan lokasi aktif akan muncul di peta.</p>
      ) : (
        <>
          <div ref={wadah} className="card" style={{ height: '60vh', padding: 0, color: 'var(--accent-primary)' }} role="region" aria-label="Peta lokasi foto" />
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{titik.length} foto berlokasi{tanpaLokasi ? ` · ${tanpaLokasi} foto tanpa lokasi GPS` : ''}. Ketuk titik untuk melihat foto.</p>
        </>
      )}
    </section>
  )
}
