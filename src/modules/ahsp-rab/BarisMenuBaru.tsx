// Menu baru langsung di tabel RAB (baris terakhir), seperti item: tanpa kartu "Simpan menu" terpisah.
// RAB kosong = baris ini langsung terbuka; sudah ada menu = tombol "Menu baru" yang membuka baris isian.
import { useState, type KeyboardEvent } from 'react'
import { Plus } from 'lucide-react'
import { KATEGORI_MENU, type KategoriMenu, type RabMenu } from '../../lib/db-types'
import { LABEL_KATEGORI } from './rab-tabel-core'
import { PilihSatuan } from './PilihSatuan'

const IKON = { 'aria-hidden': true, strokeWidth: 1.75, size: 15 } as const
type MenuBaru = Pick<RabMenu, 'kategori' | 'nama' | 'jumlah' | 'satuan'>

export function BarisMenuBaru(p: { kolom: number; awalTerbuka: boolean; onSimpan: (m: MenuBaru) => Promise<unknown> }) {
  const [buka, setBuka] = useState(p.awalTerbuka)
  const [proses, setProses] = useState(false)
  const [kategori, setKategori] = useState<KategoriMenu>('rehabilitasi')
  const [nama, setNama] = useState('')
  const [jumlah, setJumlah] = useState('1')
  const [satuan, setSatuan] = useState('Ruang')
  const ok = !!nama.trim() && /^[1-9]\d*$/.test(jumlah) && !!satuan.trim()
  const terbuka = buka || p.awalTerbuka

  if (!terbuka) {
    return (
      <tr className="baris-tambah">
        <td className="p-2"><Plus {...IKON} /></td>
        <td className="p-2" colSpan={p.kolom - 1}>
          <button type="button" className="btn btn-sm btn-ghost" aria-label="Menu baru" onClick={() => setBuka(true)}><Plus {...IKON} /> Menu</button>
        </td>
      </tr>
    )
  }
  const simpan = () => {
    if (!ok || proses) return
    setProses(true)
    void p.onSimpan({ kategori, nama: nama.trim(), jumlah: Number(jumlah), satuan: satuan.trim() })
      .then(() => { setNama(''); setJumlah('1'); if (!p.awalTerbuka) setBuka(false) })
      .finally(() => setProses(false))
  }
  const tombol = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); simpan() }
    if (e.key === 'Escape' && !p.awalTerbuka) { e.preventDefault(); setBuka(false) }
  }
  return (
    <tr className="baris-tambah baris-menu" aria-label="Menu baru">
      <td className="p-2 align-top"><Plus {...IKON} /></td>
      <td className="p-2" colSpan={p.kolom - 1}>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label" htmlFor="mb-kat">Kategori</label>
            <select id="mb-kat" className="input" aria-label="Kategori menu baru" value={kategori} disabled={proses}
              onChange={(e) => setKategori(e.target.value as KategoriMenu)} onKeyDown={tombol}>
              {KATEGORI_MENU.map((k) => <option key={k} value={k}>{LABEL_KATEGORI[k]}</option>)}
            </select>
          </div>
          <div className="grow" style={{ minWidth: '12rem' }}>
            <label className="label" htmlFor="mb-nama">Nama menu</label>
            <input id="mb-nama" className="input" aria-label="Nama menu baru" placeholder="Misal: Ruang Kelas 1" value={nama} disabled={proses}
              autoFocus={!p.awalTerbuka} onChange={(e) => setNama(e.target.value)} onKeyDown={tombol} />
          </div>
          <div style={{ width: '5rem' }}>
            <label className="label" htmlFor="mb-jumlah">Jumlah</label>
            <input id="mb-jumlah" className="input num" inputMode="numeric" aria-label="Jumlah menu baru" value={jumlah} disabled={proses}
              aria-invalid={!/^[1-9]\d*$/.test(jumlah) || undefined} onChange={(e) => setJumlah(e.target.value.replace(/\D/g, ''))} onKeyDown={tombol} />
          </div>
          <div style={{ width: '8rem' }}>
            <label className="label" htmlFor="mb-satuan">Satuan</label>
            <PilihSatuan id="mb-satuan" jenis="menu" aria-label="Satuan menu baru" value={satuan} disabled={proses}
              onChange={setSatuan} onKeyDown={tombol} />
          </div>
          <button type="button" className="btn" disabled={!ok || proses} onClick={simpan}>{proses ? 'Menyimpan…' : 'Tambah menu'}</button>
          {!p.awalTerbuka && <button type="button" className="btn btn-ghost" disabled={proses} onClick={() => setBuka(false)}>Batal</button>}
        </div>
        <p className="form-ket mt-1">Menu = satu ruang/bangunan, misal Rehabilitasi · Ruang Kelas 1. Judul, sub judul, dan item ditambah lewat tombol + di baris menu.</p>
      </td>
    </tr>
  )
}
