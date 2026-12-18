// Tambah item RAB ala Rumpaka: 1 pekerjaan, 2 analisa harga (atau lumpsum), 3 volume. Analisa yang belum ada dibuat di tempat.
import { useState } from 'react'
import { formatRupiah, parseRupiah } from '../../lib/format'
import type { AhspLengkap } from './api-pustaka'
import { simpanItem } from './api-rab'
import { bulatkan, keTeksDb, parseDesKetik } from './desimal'
import { JENIS_PEKERJAAN } from './kelompok-core'
import { JendelaAnalisa } from './JendelaAnalisa'
import { labelAhsp, PilihAhsp } from './PilihAhsp'

export function FormTambahItem(p: {
  proyekId: string
  menuId: string
  /** Kelompok baris tempat tombol diklik; kosong = ditebak dari uraian. */
  kelompok: string
  urutan: number
  daerah: string
  tahun: number
  pustakaAcuan: string | null
  ahsp: AhspLengkap[]
  sumber: (a: AhspLengkap) => 'resmi' | 'custom'
  onSelesai: () => void
  onBatal: () => void
}) {
  const [uraian, setUraian] = useState('')
  const [jenis, setJenis] = useState<'analisa' | 'lumpsum'>('analisa')
  const [analisa, setAnalisa] = useState<AhspLengkap | null>(null)
  const [satuanLs, setSatuanLs] = useState('ls')
  const [hargaTeks, setHargaTeks] = useState('')
  const [volumeTeks, setVolumeTeks] = useState('')
  const [kelompok, setKelompok] = useState(p.kelompok)
  const [jendela, setJendela] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)

  const volume = volumeTeks.trim() ? parseDesKetik(volumeTeks) : 0n
  const volumeSalah = volume === null || volume < 0n
  const harga = hargaTeks.trim() ? parseRupiah(hargaTeks) : null
  const hargaSalah = !!hargaTeks.trim() && (harga === null || harga < 0)
  const satuan = jenis === 'analisa' ? analisa?.satuan ?? '' : satuanLs.trim()
  const siap = !!uraian.trim() && !volumeSalah && (jenis === 'analisa' ? !!analisa : harga !== null && !hargaSalah && !!satuanLs.trim())
  const terisi = !!uraian.trim() || !!analisa || !!hargaTeks.trim() || !!volumeTeks.trim()

  const batal = () => { if (!terisi || window.confirm('Buang isian item ini?')) p.onBatal() }
  const pilih = (a: AhspLengkap) => { setAnalisa(a); if (!uraian.trim()) setUraian(a.uraian) }

  async function tambah() {
    if (!siap) return
    setProses(true)
    setGalat(null)
    try {
      await simpanItem({
        proyek_id: p.proyekId, menu_id: p.menuId, urutan: p.urutan,
        ahsp_id: jenis === 'analisa' ? analisa!.id : null,
        uraian: uraian.trim(), satuan,
        volume: keTeksDb(bulatkan(volume!, 4)),
        harga_manual: jenis === 'lumpsum' ? harga! : null,
        ...(kelompok.trim() ? { kelompok: kelompok.trim().slice(0, 80) } : {}),
      })
      p.onSelesai()
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal menambah item')
    } finally {
      setProses(false)
    }
  }

  return (
    <div className="space-y-3" aria-label="Tambah item RAB">
      <section className="grup-form space-y-2">
        <h3 className="font-semibold">1 · Pekerjaan</h3>
        <p className="form-ket">Digunakan untuk: menamai pekerjaan dan memilih cara menghitung harganya.</p>
        <div>
          <label className="label" htmlFor="ti-uraian">Uraian pekerjaan</label>
          <input id="ti-uraian" className="input" value={uraian} onChange={(e) => setUraian(e.target.value)} placeholder="Contoh: Pasang lisplang GRC" />
        </div>
        <div role="radiogroup" aria-label="Jenis harga" className="flex flex-wrap gap-2">
          {([['analisa', 'Pakai analisa'], ['lumpsum', 'Lumpsum']] as const).map(([j, t]) => (
            <label key={j} className={`seg-btn cursor-pointer${jenis === j ? ' is-active' : ''}`}>
              <input type="radio" name="ti-jenis" className="sr-only" checked={jenis === j} onChange={() => setJenis(j)} />{t}
            </label>
          ))}
        </div>
      </section>

      {jenis === 'analisa' ? (
        <section className="grup-form space-y-2">
          <h3 className="font-semibold">2 · Analisa harga</h3>
          <p className="form-ket">Digunakan untuk: memilih analisa dari AHSP resmi atau custom. Harga satuan dihitung otomatis dari analisa.</p>
          {analisa ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">{labelAhsp(analisa)} ({analisa.satuan})</span>
              <span className={`badge ${p.sumber(analisa) === 'custom' ? 'warn' : 'ok'}`}>{p.sumber(analisa) === 'custom' ? 'AHSP custom' : 'AHSP resmi'}</span>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setAnalisa(null)}>Ganti analisa</button>
            </div>
          ) : (
            <PilihAhsp ahsp={p.ahsp} sumber={p.sumber} onPilih={pilih} onTambahBaru={(cari) => setJendela(uraian.trim() || cari)} />
          )}
        </section>
      ) : (
        <section className="grup-form space-y-2">
          <h3 className="font-semibold">2 · Harga lumpsum</h3>
          <p className="form-ket">Digunakan untuk: pekerjaan borongan yang harganya langsung diketik, tanpa analisa.</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <div><label className="label" htmlFor="ti-sat">Satuan</label>
              <input id="ti-sat" className="input" value={satuanLs} onChange={(e) => setSatuanLs(e.target.value)} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="ti-harga">Harga satuan</label>
              <input id="ti-harga" className="input num" inputMode="numeric" value={hargaTeks} onChange={(e) => setHargaTeks(e.target.value)} placeholder="Contoh: 750.000" aria-invalid={hargaSalah} />
              {hargaSalah ? <p className="field-error">Harga tidak terbaca</p> : harga !== null && <p className="form-ket num">{formatRupiah(harga)}</p>}</div>
          </div>
        </section>
      )}

      <section className="grup-form space-y-2">
        <h3 className="font-semibold">3 · Volume</h3>
        <p className="form-ket">Digunakan untuk: banyaknya pekerjaan. Boleh dikosongkan dulu dan diisi nanti di tabel.</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <div><label className="label" htmlFor="ti-vol">Volume</label>
            <input id="ti-vol" className="input num" inputMode="decimal" value={volumeTeks} onChange={(e) => setVolumeTeks(e.target.value)} placeholder="0" aria-invalid={volumeSalah} />
            {volumeSalah && <p className="field-error">Volume tidak terbaca</p>}</div>
          <div><span className="label">Satuan</span>
            <p className="text-sm py-2">{satuan || (jenis === 'analisa' ? 'ikut analisa' : '—')}</p></div>
          <div><label className="label" htmlFor="ti-kel">Kelompok</label>
            <input id="ti-kel" className="input" list="ti-kel-list" value={kelompok} onChange={(e) => setKelompok(e.target.value)} placeholder="Ditebak dari uraian" />
            <datalist id="ti-kel-list">{JENIS_PEKERJAAN.map(([n]) => <option key={n} value={n} />)}</datalist></div>
        </div>
      </section>

      {galat && <p className="field-error" role="alert">{galat}</p>}
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={batal}>Batal</button>
        <button type="button" className="btn btn-primary" disabled={!siap || proses} onClick={() => void tambah()}>{proses ? 'Menyimpan…' : 'Tambah ke RAB'}</button>
      </div>

      {jendela !== null && (
        <JendelaAnalisa uraianAwal={jendela} daerah={p.daerah} tahun={p.tahun} pustakaAcuan={p.pustakaAcuan}
          kodeCustom={p.ahsp.filter((a) => p.sumber(a) === 'custom').map((a) => a.kode)}
          onTutup={() => setJendela(null)}
          onSimpan={(a) => { setJendela(null); pilih(a) }} />
      )}
    </div>
  )
}
