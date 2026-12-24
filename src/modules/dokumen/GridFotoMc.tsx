// Dokumentasi foto MC ala RumpakaSupervisor: tonggak 0/25/50/100% per pekerjaan, grid 3 foto per baris berlabel persen.
import type { FotoPakai, TahapFoto } from '../../lib/db-types'
import { useFoto, useUrlTanda } from '../pengawasan/api-foto'
import { itemPakai } from '../pengawasan/galeri-grup-core'

export type TonggakFoto = Extract<TahapFoto, 'nol' | 'dua_lima' | 'lima_puluh' | 'seratus'>
const PERSEN: Record<TonggakFoto, string> = { nol: '0%', dua_lima: '25%', lima_puluh: '50%', seratus: '100%' }

interface FotoMin { id: string; tahap: string; menu_id: string | null; rab_item_id: string | null; path_thumb: string; diambil_pada: string | null; dibuat_pada: string; pakai?: FotoPakai[] }
export interface SelFoto { kunci: string; label: string; tahap: TonggakFoto; foto: FotoMin }

interface RabMin { menu: { id: string; urutan: number; nama: string }[]; item: { id: string; menu_id: string; urutan: number; uraian: string }[] }
const waktu = (f: FotoMin) => f.diambil_pada ?? f.dibuat_pada

/** Urut menu → item RAB → foto umum ruang; tiap pekerjaan & tonggak ambil foto terbaru. */
export function susunGridFoto(rab: RabMin, foto: FotoMin[], tahap: TonggakFoto[]): SelFoto[] {
  const terbaru = (xs: FotoMin[]) => [...xs].sort((a, b) => waktu(b).localeCompare(waktu(a)))[0]
  const hasil: SelFoto[] = []
  const tambah = (kunci: string, label: string, xs: FotoMin[]) => {
    for (const t of tahap) { const f = terbaru(xs.filter((x) => x.tahap === t)); if (f) hasil.push({ kunci: `${kunci}-${t}`, label, tahap: t, foto: f }) }
  }
  for (const m of [...rab.menu].sort((a, b) => a.urutan - b.urutan)) {
    for (const i of rab.item.filter((x) => x.menu_id === m.id).sort((a, b) => a.urutan - b.urutan)) tambah(i.id, i.uraian, foto.filter((f) => itemPakai(f).includes(i.id)))
    tambah(m.id, m.nama, foto.filter((f) => f.menu_id === m.id && !f.rab_item_id))
  }
  return hasil
}

export function GridFotoMc({ proyekId, rab, tahap }: { proyekId: string; rab: RabMin; tahap: TonggakFoto[] }) {
  const q = useFoto(proyekId)
  const sel = susunGridFoto(rab, (q.data ?? []) as FotoMin[], tahap)
  const url = useUrlTanda(sel.map((s) => s.foto.path_thumb))
  if (q.isLoading) return <p className="text-sm" role="status">Memuat foto…</p>
  if (!sel.length) return <p>Belum ada foto bertanda {tahap.map((t) => PERSEN[t]).join(', ')} di galeri.</p>
  return (
    <ul className="grid-foto-mc" aria-label="Dokumentasi foto">
      {sel.map((s) => {
        const teks = `${s.label} · ${PERSEN[s.tahap]}`
        const src = url.data?.get(s.foto.path_thumb)
        return (
          <li key={s.kunci}>
            <figure>
              {src ? <img src={src} alt={teks} /> : <div className="grid-foto-kosong" aria-hidden="true" />}
              <figcaption>{teks}</figcaption>
            </figure>
          </li>
        )
      })}
    </ul>
  )
}
