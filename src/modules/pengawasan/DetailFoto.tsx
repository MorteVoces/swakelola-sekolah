import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { tanya } from '../../layout/Tanya'
import type { Foto, RabItem, RabMenu } from '../../lib/db-types'
import { formatTanggal } from '../../lib/format'
import type { TagFoto } from './antrean-foto'
import { useUrlTanda } from './api-foto'
import { LABEL_TAHAP } from './foto-core'
import { namaCco, tanggalFoto } from './galeri-grup-core'
import { IsianTag } from './IsianTag'
import { LepasPakai } from './LepasPakai'

function waktu(iso: string | null): string {
  if (!iso) return 'Tidak diketahui'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}

/** Laporan yang memakai foto; pemakaian tambahan bisa dilepas satu per satu. */
function DipakaiDi({ foto, item, tanggalLaporan, bolehUbah, onAsal }: { onAsal?: () => void; foto: Foto; item: Pick<RabItem, 'id' | 'uraian'>[]; tanggalLaporan: ReadonlySet<string>; bolehUbah: boolean }) {
  const uraian = (id: string) => `Backup volume: ${item.find((i) => i.id === id)?.uraian ?? 'item pekerjaan'}`
  const utama = [
    ...(tanggalLaporan.has(tanggalFoto(foto)) ? [`Laporan harian ${formatTanggal(tanggalFoto(foto))}`] : []),
    ...(foto.rab_item_id ? [uraian(foto.rab_item_id)] : []),
  ]
  const tambahan = (foto.pakai ?? []).map((k) => ({ k, teks: k.tanggal ? `Laporan harian ${formatTanggal(k.tanggal)}` : k.rab_item_id ? uraian(k.rab_item_id) : k.cco ? `CCO: ${namaCco(k.cco)}` : 'CCO' }))
  return (
    <section aria-label="Dipakai di" className="space-y-1 text-sm">
      <h3 className="font-semibold">Dipakai di</h3>
      {!utama.length && !tambahan.length && <p style={{ color: 'var(--text-secondary)' }}>Belum dipakai di laporan mana pun.</p>}
      <ul>
        {utama.map((t, i) => (
          <li key={t} className="flex flex-wrap items-center gap-2 py-1"><span className="mr-auto">{t}</span>
            {bolehUbah && i === 0 && foto.tanggal_laporan && t.startsWith('Laporan harian') && onAsal && <button type="button" className="btn btn-sm btn-ghost" onClick={onAsal}>Kembali ke tanggal diambil</button>}</li>
        ))}
        {tambahan.map(({ k, teks }) => (
          <li key={k.id} className="flex flex-wrap items-center gap-2 py-1"><span className="mr-auto">{teks}</span>
            {bolehUbah && <LepasPakai proyekId={foto.proyek_id} foto={foto} cocok={(x) => x.id === k.id} kelas="" />}</li>
        ))}
      </ul>
    </section>
  )
}

export function DetailFoto({ foto, menu, item, namaPengunggah, bolehUbah, bolehHapus, onSimpan, onHapus, onTutup, tanggalLaporan, onAsal }: {
  foto: Foto
  menu: RabMenu[]
  item: Pick<RabItem, 'id' | 'menu_id' | 'uraian'>[]
  namaPengunggah: string | null
  bolehUbah: boolean
  bolehHapus: boolean
  onSimpan: (tag: TagFoto) => Promise<void>
  onHapus: () => Promise<void>
  onTutup: () => void
  /** Tanggal yang punya laporan harian; kosong = belum dimuat, pemakaian tidak ditampilkan. */
  tanggalLaporan?: ReadonlySet<string>
  /** Kembalikan foto yang pernah dipindah ke tanggal aslinya. */
  onAsal?: () => Promise<void>
}) {
  const url = useUrlTanda([foto.path]).data?.get(foto.path)
  const [tag, setTag] = useState<TagFoto>({
    menu_id: foto.menu_id, rab_item_id: foto.rab_item_id, tahap: foto.tahap, arah: foto.arah, keterangan: foto.keterangan,
  })
  const [galat, setGalat] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  const jalankan = async (f: () => Promise<void>) => {
    setProses(true)
    setGalat(null)
    try {
      await f()
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal')
    } finally {
      setProses(false)
    }
  }
  const adaGps = foto.lat !== null && foto.lng !== null
  const kotak = useRef<HTMLDivElement>(null)
  const fokusSebelum = useRef<Element | null>(null)
  useEffect(() => {
    fokusSebelum.current = document.activeElement
    kotak.current?.querySelector<HTMLElement>('button, [href], input, select')?.focus()
    return () => (fokusSebelum.current as HTMLElement | null)?.focus?.()
  }, [])
  // Escape menutup; Tab berputar di dalam dialog.
  const tombol = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onTutup()
      return
    }
    if (e.key !== 'Tab' || !kotak.current) return
    const bisa = [...kotak.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select')]
    if (bisa.length === 0) return
    const pertama = bisa[0]
    const terakhir = bisa[bisa.length - 1]
    if (e.shiftKey && document.activeElement === pertama) {
      e.preventDefault()
      terakhir.focus()
    } else if (!e.shiftKey && document.activeElement === terakhir) {
      e.preventDefault()
      pertama.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto p-4" style={{ background: 'var(--overlay)' }}>
      <div ref={kotak} role="dialog" aria-modal="true" aria-label="Detail foto" className="card w-full max-w-3xl space-y-3" onKeyDown={tombol}>
        <div className="flex items-center gap-2">
          <h2 className="font-semibold mr-auto">{LABEL_TAHAP[foto.tahap]}{foto.arah ? ` · Arah ${foto.arah}` : ''}</h2>
          <button type="button" className="btn btn-sm" onClick={onTutup}>Tutup</button>
        </div>
        {url
          ? <img src={url} alt={foto.keterangan || LABEL_TAHAP[foto.tahap]} className="w-full rounded" style={{ background: 'var(--bg-hover)' }} />
          : <div className="h-64 animate-pulse rounded" style={{ background: 'var(--bg-hover)' }} aria-label="Memuat foto" />}
        <dl className="grid gap-1 text-sm sm:grid-cols-2">
          <div><dt className="inline" style={{ color: 'var(--text-secondary)' }}>Diambil: </dt><dd className="inline num">{waktu(foto.diambil_pada)}</dd></div>
          <div><dt className="inline" style={{ color: 'var(--text-secondary)' }}>Sumber: </dt><dd className="inline">{foto.sumber === 'kamera' ? 'Kamera' : 'Galeri HP'}</dd></div>
          <div>
            <dt className="inline" style={{ color: 'var(--text-secondary)' }}>Lokasi: </dt>
            <dd className="inline">
              {adaGps
                ? <a className="underline num" href={`https://www.google.com/maps?q=${foto.lat},${foto.lng}`} target="_blank" rel="noreferrer">{Number(foto.lat).toFixed(5)}, {Number(foto.lng).toFixed(5)}</a>
                : 'Tidak ada data lokasi'}
            </dd>
          </div>
          <div><dt className="inline" style={{ color: 'var(--text-secondary)' }}>Diunggah: </dt><dd className="inline">{namaPengunggah ? `${namaPengunggah}, ` : ''}{waktu(foto.dibuat_pada)}</dd></div>
        </dl>
        {tanggalLaporan && <DipakaiDi foto={foto} item={item} tanggalLaporan={tanggalLaporan} bolehUbah={bolehUbah} onAsal={onAsal && (() => void jalankan(onAsal))} />}
        {bolehUbah && <IsianTag awalan="detail" nilai={tag} ubah={setTag} menu={menu} item={item} />}
        {galat && <p className="field-error" role="alert">{galat}</p>}
        {(bolehUbah || bolehHapus) && (
          <div className="flex gap-2">
            {bolehUbah && (
              <button type="button" className="btn btn-primary" disabled={proses} onClick={() => void jalankan(() => onSimpan(tag))}>Simpan perubahan</button>
            )}
            {bolehHapus && (
              <button type="button" className="btn ml-auto" disabled={proses}
                onClick={async () => { if (await tanya('Hapus foto ini? Tindakan ini tidak bisa dibatalkan.')) void jalankan(onHapus) }}>Hapus foto</button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
