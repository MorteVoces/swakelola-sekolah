// Titik peta foto (murni): hanya foto dengan GPS sah; (0,0) dianggap tidak ada lokasi.
import type { Foto } from '../../lib/db-types'

type F = Pick<Foto, 'id' | 'lat' | 'lng' | 'tahap' | 'menu_id' | 'keterangan' | 'path_thumb' | 'diambil_pada'>

export function titikFoto<T extends F>(xs: T[]) {
  const sah = (x: T) => x.lat != null && x.lng != null && !(Number(x.lat) === 0 && Number(x.lng) === 0)
    && Math.abs(Number(x.lat)) <= 90 && Math.abs(Number(x.lng)) <= 180
  const titik = xs.filter(sah).map((x) => ({ ...x, lat: Number(x.lat), lng: Number(x.lng) }))
  const batas = titik.length
    ? [[Math.min(...titik.map((t) => t.lat)), Math.min(...titik.map((t) => t.lng))], [Math.max(...titik.map((t) => t.lat)), Math.max(...titik.map((t) => t.lng))]] as [[number, number], [number, number]]
    : null
  return { titik, batas, tanpaLokasi: xs.length - titik.length }
}
