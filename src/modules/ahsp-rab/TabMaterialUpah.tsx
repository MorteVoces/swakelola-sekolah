// Tab "Material dan Upah" di halaman Pustaka: harga upah, material, dan alat per daerah/tahun, dikelompokkan per kategori
// (seperti lembar Daftar Harga Bahan/Upah Excel tim), bisa disaring per jenis/kategori dan ditambah per kategori.
import { Fragment, useMemo, useState } from 'react'
import { InputRupiah } from '../../layout/InputRupiah'
import { PilihSatuan } from './PilihSatuan'
import { Plus } from 'lucide-react'
import type { JenisSumberDaya, Pustaka, SumberDaya } from '../../lib/db-types'
import { formatRupiah, parseRupiah } from '../../lib/format'
import { imporSumberDaya, simpanHargaDasar } from './api-pustaka'
import { parseSumberDaya } from './excel-core'
import { kategoriTampil, kelompokkanSd, kodeSdBerikut, LABEL_JENIS_SD } from './material-core'
import { PanelImpor } from './PanelImpor'

/** Daftar panjang dipotong supaya HP tetap ringan; saring atau cari untuk mempersempit. */
const BATAS_TAMPIL = 300
const IKON = { 'aria-hidden': true, strokeWidth: 1.75, size: 14 } as const

interface Baru { kode: string; nama: string; jenis: JenisSumberDaya; kategori: string; satuan: string; harga: string; kodeDiubah: boolean }

export function TabMaterialUpah(p: { pustaka: Pustaka; sd: SumberDaya[]; harga: Map<string, bigint>; boleh: boolean; daerah: string; tahun: number; segarkan: () => void }) {
  const [galat, setGalat] = useState<string | null>(null)
  const [cari, setCari] = useState('')
  const [jenis, setJenis] = useState<JenisSumberDaya | 'semua'>('semua')
  const [kategori, setKategori] = useState('')
  const [baru, setBaru] = useState<Baru | null>(null)
  const [proses, setProses] = useState(false)
  const siapDaerah = !!p.daerah.trim() && p.tahun >= 2000
  const kodeAda = useMemo(() => p.sd.map((s) => s.kode), [p.sd])
  const semuaKategori = useMemo(() => [...new Set(p.sd.map(kategoriTampil))].sort((a, b) => a.localeCompare(b, 'id')), [p.sd])
  const q = cari.trim().toLowerCase()
  const tersaring = p.sd.filter((s) => (jenis === 'semua' || s.jenis === jenis) && (!kategori || kategoriTampil(s) === kategori)
    && (!q || s.kode.toLowerCase().includes(q) || s.nama.toLowerCase().includes(q)))
  const grup = kelompokkanSd(tersaring)
  let sisa = BATAS_TAMPIL

  const bukaBaru = (j: JenisSumberDaya, kat: string) =>
    setBaru({ kode: kodeSdBerikut(j, kodeAda), nama: '', jenis: j, kategori: kat, satuan: '', harga: '', kodeDiubah: false })

  async function ubahHarga(s: SumberDaya, teks: string) {
    const n = parseRupiah(teks)
    if (n === null) return setGalat(`Harga ${s.kode} tidak terbaca`)
    setGalat(null)
    try {
      await simpanHargaDasar(s.id, p.daerah.trim(), p.tahun, BigInt(n))
      p.segarkan()
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal menyimpan harga')
    }
  }

  async function simpanBaru() {
    if (!baru) return
    const n = parseRupiah(baru.harga)
    if (!baru.kode.trim() || !baru.nama.trim() || !baru.satuan.trim() || n === null) return setGalat('Lengkapi kode, uraian, satuan, dan harga')
    if (kodeAda.some((k) => k.toLowerCase() === baru.kode.trim().toLowerCase())) return setGalat(`Kode ${baru.kode.trim()} sudah dipakai`)
    setProses(true)
    try {
      const kat = baru.kategori.trim().slice(0, 80)
      await imporSumberDaya([{ kode: baru.kode.trim(), nama: baru.nama.trim(), jenis: baru.jenis, satuan: baru.satuan.trim(), harga: BigInt(n), ...(kat ? { kategori: kat } : {}) }],
        p.daerah.trim(), p.tahun, p.pustaka.id)
      setBaru(null)
      setGalat(null)
      p.segarkan()
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setProses(false)
    }
  }

  return (
    <div className="card space-y-3">
      <p className="form-ket">Digunakan untuk: daftar harga upah tenaga kerja, material, dan sewa alat per daerah dan tahun, dikelompokkan per kategori.</p>
      {p.boleh && siapDaerah && (
        <PanelImpor label="material dan upah" sheet="SUMBER_DAYA" parse={parseSumberDaya}
          ringkasan={(d) => `${d.length} item (${p.daerah} ${p.tahun})`}
          simpan={async (d) => { await imporSumberDaya(d, p.daerah.trim(), p.tahun, p.pustaka.id); p.segarkan() }} />
      )}
      {!siapDaerah && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Isi daerah dan tahun harga dulu.</p>}
      {galat && <p className="field-error" role="alert">{galat}</p>}
      <div className="flex flex-wrap items-end gap-3">
        <div role="radiogroup" aria-label="Saring jenis" className="flex flex-wrap gap-2">
          {(['semua', 'upah', 'bahan', 'alat'] as const).map((j) => (
            <label key={j} className={`seg-btn cursor-pointer${jenis === j ? ' is-active' : ''}`}>
              <input type="radio" name="saring-jenis-sd" className="sr-only" checked={jenis === j} onChange={() => setJenis(j)} />
              {j === 'semua' ? 'Semua' : LABEL_JENIS_SD[j]}
            </label>
          ))}
        </div>
        <div>
          <label className="label" htmlFor="saring-kategori">Kategori</label>
          <select id="saring-kategori" className="input" value={kategori} onChange={(e) => setKategori(e.target.value)}>
            <option value="">Semua kategori</option>
            {semuaKategori.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </div>
        <div className="grow min-w-48">
          <label className="label" htmlFor="cari-sd">Cari</label>
          <input id="cari-sd" className="input" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Kode atau uraian" />
        </div>
        {p.boleh && siapDaerah && !baru && (
          <button type="button" className="btn" onClick={() => bukaBaru(jenis === 'semua' ? 'bahan' : jenis, kategori)}><Plus {...IKON} /> Tambah item</button>
        )}
      </div>

      {baru && (
        <div className="grup-form space-y-2" aria-label="Item baru">
          <div className="grid gap-2 sm:grid-cols-6 items-end">
            <div><label className="label" htmlFor="sd-jenis">Jenis</label>
              <select id="sd-jenis" className="input" value={baru.jenis}
                onChange={(e) => { const j = e.target.value as JenisSumberDaya; setBaru({ ...baru, jenis: j, kode: baru.kodeDiubah ? baru.kode : kodeSdBerikut(j, kodeAda) }) }}>
                <option value="upah">Upah</option><option value="bahan">Material</option><option value="alat">Alat</option>
              </select></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="sd-kategori">Kategori item</label>
              <input id="sd-kategori" className="input" list="sd-kategori-list" value={baru.kategori} placeholder="Mis. Agregat & perekat"
                onChange={(e) => setBaru({ ...baru, kategori: e.target.value })} />
              <datalist id="sd-kategori-list">{semuaKategori.map((k) => <option key={k} value={k} />)}</datalist></div>
            <div><label className="label" htmlFor="sd-kode">Kode</label>
              <input id="sd-kode" className="input" value={baru.kode} onChange={(e) => setBaru({ ...baru, kode: e.target.value, kodeDiubah: true })} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="sd-nama">Uraian</label>
              <input id="sd-nama" className="input" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} /></div>
            <div><label className="label" htmlFor="sd-satuan">Satuan</label>
              <PilihSatuan key={baru.jenis} id="sd-satuan" jenis={baru.jenis} value={baru.satuan} onChange={(v) => setBaru({ ...baru, satuan: v })} /></div>
            <div><label className="label" htmlFor="sd-harga">Harga</label>
              <InputRupiah id="sd-harga" value={baru.harga} onChange={(e) => setBaru({ ...baru, harga: e.target.value })} /></div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn" onClick={() => setBaru(null)}>Batal</button>
            <button type="button" className="btn btn-primary" disabled={proses} onClick={() => void simpanBaru()}>{proses ? 'Menyimpan…' : 'Simpan item'}</button>
          </div>
        </div>
      )}

      {tersaring.length > BATAS_TAMPIL && (
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Menampilkan {BATAS_TAMPIL} dari {tersaring.length}. Saring atau cari untuk mempersempit.</p>
      )}
      {!tersaring.length && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada item{q || kategori || jenis !== 'semua' ? ' yang cocok' : ''}.</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: 'var(--bg-table-head)' }}>
              <th className="p-2 text-left" style={{ width: '12%' }}>Kode</th><th className="p-2 text-left">Uraian</th>
              <th className="p-2" style={{ width: '10%' }}>Satuan</th><th className="p-2 text-right" style={{ width: '22%' }}>Harga {p.daerah} {p.tahun}</th>
            </tr>
          </thead>
          <tbody>
            {grup.map((g) => {
              if (sisa <= 0) return null
              const isi = g.isi.slice(0, sisa)
              sisa -= isi.length
              return (
                <Fragment key={`${g.jenis}|${g.kategori}`}>
                  <tr className="tbl-group" aria-label={`${g.kategori} · ${g.isi.length} item`}>
                    <td colSpan={4} className="p-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold mr-auto">{g.kategori} <span className="badge">{LABEL_JENIS_SD[g.jenis]}</span> <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{g.isi.length} item</span></span>
                        {p.boleh && siapDaerah && (
                          <button type="button" className="btn btn-sm btn-ghost" aria-label={`Tambah di ${g.kategori}`} onClick={() => bukaBaru(g.jenis, g.kategori)}>
                            <Plus {...IKON} /> Tambah
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {isi.map((s) => {
                    const h = p.harga.get(s.id)
                    return (
                      <tr key={s.id} aria-label={`${s.kode} ${s.nama}`} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                        <td className="p-2">{s.kode}</td>
                        <td className="p-2" style={{ overflowWrap: 'anywhere' }}>{s.nama}</td>
                        <td className="p-2 text-center">{s.satuan}</td>
                        <td className="p-2 num">
                          {p.boleh && siapDaerah ? (
                            <SelHarga key={`${s.id}|${p.daerah}|${p.tahun}|${h ?? ''}`} label={`Harga ${s.kode}`} awal={h === undefined ? '' : String(h)} onSimpan={(t) => void ubahHarga(s, t)} />
                          ) : h === undefined ? <span className="badge warn">Belum ada</span> : formatRupiah(Number(h))}
                        </td>
                      </tr>
                    )
                  })}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Harga dasar di tabel: tampil rupiah, disimpan saat keluar sel bila berubah. */
function SelHarga({ label, awal, onSimpan }: { label: string; awal: string; onSimpan: (teks: string) => void }) {
  const [v, setV] = useState(awal)
  return <InputRupiah aria-label={label} className="input w-40" placeholder="Belum ada" value={v} onChange={(e) => setV(e.target.value)}
    onBlur={() => { if (v.trim() && v !== awal) onSimpan(v) }} />
}
