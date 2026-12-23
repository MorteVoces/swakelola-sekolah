// Tambah item RAB langsung di tabel, seperti mengetik baris baru di Excel: kode analisa (cari AHSP, kolom sendiri),
// uraian bebas, satuan, volume, harga. Pilih AHSP = satuan & harga ikut analisa; tanpa AHSP = harga diketik. Enter = simpan.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { InputRupiah } from '../../layout/InputRupiah'
import { Plus, X } from 'lucide-react'
import { formatRupiah, parseRupiah } from '../../lib/format'
import type { AhspLengkap } from './api-pustaka'
import { simpanItem } from './api-rab'
import { bulatkan, keTeksDb, parseDesKetik, SKALA } from './desimal'
import { JENIS_PEKERJAAN, kelompokOtomatis } from './kelompok-core'
import { jalurKelompok } from './rab-tabel-core'
import { JendelaAnalisa } from './JendelaAnalisa'
import { PilihSatuan } from './PilihSatuan'

const IKON = { 'aria-hidden': true, strokeWidth: 1.75, size: 15 } as const
const rp = (n: number) => formatRupiah(n).replace(/^Rp\s?/, '')

/** AHSP yang cocok dengan teks: semua kata harus ada di kode atau uraian. */
export function cocokAhsp(ahsp: AhspLengkap[], teks: string, maks = 8): AhspLengkap[] {
  const kata = teks.toLowerCase().split(/\s+/).filter(Boolean)
  if (!kata.length || teks.trim().length < 2) return []
  return ahsp.filter((a) => { const s = `${a.kode} ${a.uraian}`.toLowerCase(); return kata.every((k) => s.includes(k)) }).slice(0, maks)
}

/** Saran analisa dari uraian bebas: urut menurut banyaknya kata yang cocok (minimal 2 kata, atau 1 bila uraian sekata). */
export function saranDariUraian(ahsp: AhspLengkap[], uraian: string, maks = 8): AhspLengkap[] {
  const kata = [...new Set(uraian.toLowerCase().split(/[^a-z0-9.]+/).filter((k) => k.length >= 3))]
  if (!kata.length) return []
  const ambang = Math.min(2, kata.length)
  return ahsp.map((a) => { const s = `${a.kode} ${a.uraian}`.toLowerCase(); return { a, n: kata.filter((k) => s.includes(k)).length } })
    .filter((x) => x.n >= ambang).sort((x, y) => y.n - x.n).slice(0, maks).map((x) => x.a)
}

export function BarisTambahItem(p: {
  proyekId: string
  menuId: string
  namaMenu: string
  urutan: number
  /** Jumlah kolom tabel (untuk baris galat). */
  kolom: number
  daerah: string
  tahun: number
  pustakaAcuan: string | null
  ahsp: AhspLengkap[]
  sumber: (a: AhspLengkap) => 'resmi' | 'custom'
  kelompokAda: string[]
  /** Ditambah dari judul/sub judul: kelompok tetap (jalur "Judul › Sub judul"), tanpa isian kelompok. */
  kelompok?: string
  onSelesai: () => unknown
}) {
  const [kodeTeks, setKodeTeks] = useState('')
  const [fokusKode, setFokusKode] = useState(false)
  const [uraian, setUraian] = useState('')
  const [analisa, setAnalisa] = useState<AhspLengkap | null>(null)
  const [satuanTeks, setSatuanTeks] = useState('')
  const [volumeTeks, setVolumeTeks] = useState('')
  const [hargaTeks, setHargaTeks] = useState('')
  const [kelompok, setKelompok] = useState('')
  const [aktif, setAktif] = useState(-1)
  const [tutupSaran, setTutupSaran] = useState(false)
  const [jendela, setJendela] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const refKode = useRef<HTMLInputElement>(null)
  const refVolume = useRef<HTMLInputElement>(null)
  // Fokus kembali ke kolom kode setelah tersimpan (input baru bisa difokus setelah tidak disabled lagi)
  const fokusAwal = useRef(false)
  useEffect(() => {
    if (!proses && fokusAwal.current) { fokusAwal.current = false; refKode.current?.focus() }
  }, [proses])

  const tetap = p.kelompok?.trim() || ''
  const di = `di ${tetap ? jalurKelompok(tetap).at(-1) : p.namaMenu}`
  const idSaran = `saran-ahsp-${useId().replace(/:/g, '')}`
  // Cari dari yang diketik di kolom kode; kolom kode masih kosong = cari dari uraian
  const cari = kodeTeks.trim() ? kodeTeks : fokusKode ? uraian : ''
  const saran = analisa || tutupSaran ? [] : kodeTeks.trim() ? cocokAhsp(p.ahsp, kodeTeks) : saranDariUraian(p.ahsp, cari)
  const namaBaru = uraian.trim() || kodeTeks.trim()
  const tawarBaru = !analisa && !tutupSaran && cari.trim().length >= 2 && namaBaru.length >= 2
  const buka = (fokusKode || !!kodeTeks.trim()) && (saran.length > 0 || tawarBaru)
  const volume = volumeTeks.trim() ? parseDesKetik(volumeTeks) : 0n
  const harga = hargaTeks.trim() ? parseRupiah(hargaTeks) : null
  const jumlah = !analisa && harga !== null && volume !== null ? Math.round(harga * (Number(volume) / Number(SKALA))) : null
  const pilihanKelompok = [...new Set([...JENIS_PEKERJAAN.map(([n]) => n), ...p.kelompokAda])]

  const kosongkan = () => {
    setKodeTeks(''); setUraian(''); setAnalisa(null); setSatuanTeks(''); setVolumeTeks(''); setHargaTeks(''); setKelompok('')
    setAktif(-1); setTutupSaran(false); setGalat(null)
  }
  const pilih = (a: AhspLengkap) => {
    // Uraian bebas: nama dari analisa hanya mengisi bila uraian masih kosong
    setAnalisa(a); setKodeTeks(''); setUraian((u) => (u.trim() ? u : a.uraian)); setAktif(-1); setGalat(null)
    requestAnimationFrame(() => refVolume.current?.focus())
  }
  const lepas = () => { setAnalisa(null); setTutupSaran(false); requestAnimationFrame(() => refKode.current?.focus()) }

  async function simpan() {
    if (proses) return
    const u = uraian.trim()
    if (!u) return setGalat('Isi uraian pekerjaan dulu')
    if (volume === null || volume < 0n) return setGalat('Volume tidak terbaca')
    if (!analisa) {
      if (!hargaTeks.trim()) return setGalat('Isi harga satuan atau pilih kode analisa')
      if (harga === null || harga < 0) return setGalat('Harga satuan tidak terbaca')
    }
    setProses(true)
    setGalat(null)
    try {
      await simpanItem({
        proyek_id: p.proyekId, menu_id: p.menuId, urutan: p.urutan,
        ahsp_id: analisa?.id ?? null,
        uraian: u, satuan: analisa ? analisa.satuan : satuanTeks.trim() || 'ls',
        volume: keTeksDb(bulatkan(volume, 4)),
        harga_manual: analisa ? null : harga,
        ...(tetap ? { kelompok: tetap.slice(0, 80) } : kelompok.trim() ? { kelompok: kelompok.trim().slice(0, 80) } : {}),
      })
      kosongkan()
      fokusAwal.current = true
      await p.onSelesai()
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal menambah item')
    } finally {
      setProses(false)
    }
  }

  const tombol = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); void simpan() }
    if (e.key === 'Escape') { e.preventDefault(); kosongkan(); refKode.current?.focus() }
  }
  const tombolKode = (e: KeyboardEvent<HTMLInputElement>) => {
    if (buka && e.key === 'ArrowDown') { e.preventDefault(); setAktif((i) => Math.min(i + 1, saran.length - 1)) }
    else if (buka && e.key === 'ArrowUp') { e.preventDefault(); setAktif((i) => Math.max(i - 1, -1)) }
    else if (buka && e.key === 'Enter' && aktif >= 0) { e.preventDefault(); pilih(saran[aktif]) }
    else if (buka && e.key === 'Escape') { e.preventDefault(); setTutupSaran(true); setAktif(-1) }
    else tombol(e)
  }

  return (
    <>
      <tr className="baris-tambah" aria-label={`Item baru ${di}`}>
        <td className="p-2 align-top"><Plus {...IKON} /></td>
        <td className="p-2 align-top" style={{ minWidth: '7rem' }}>
          {analisa ? (
            <div className="flex flex-wrap items-center gap-1 py-1">
              <span className={`badge ${p.sumber(analisa) === 'custom' ? 'warn' : 'ok'}`} title={p.sumber(analisa) === 'custom' ? 'AHSP custom' : 'AHSP resmi'}>{analisa.kode}</span>
              <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label="Lepas analisa" onClick={lepas}><X {...IKON} /></button>
            </div>
          ) : (
            <input ref={refKode} className="input num" role="combobox" aria-label={`Kode analisa item baru ${di}`} aria-expanded={buka}
              aria-controls={idSaran} aria-autocomplete="list" aria-activedescendant={aktif >= 0 ? `${idSaran}-${aktif}` : undefined}
              placeholder="Cari kode" value={kodeTeks} disabled={proses}
              onFocus={() => setFokusKode(true)} onBlur={() => setFokusKode(false)}
              onChange={(e) => { setKodeTeks(e.target.value); setTutupSaran(false); setAktif(-1); setGalat(null) }} onKeyDown={tombolKode} />
          )}
        </td>
        <td className="p-2 align-top">
          <input className="input" aria-label={`Uraian item baru ${di}`} placeholder="Nama pekerjaan (bebas)" value={uraian} disabled={proses}
            onChange={(e) => { setUraian(e.target.value); setGalat(null) }} onKeyDown={tombol} />
          {buka && (
            <div role="listbox" id={idSaran} aria-label="Pilihan analisa" className="list-row mt-1 flex flex-col gap-0.5">
              {saran.map((a, i) => (
                <button key={a.id} id={`${idSaran}-${i}`} type="button" role="option" aria-selected={i === aktif}
                  className={`btn btn-ghost justify-start text-left${i === aktif ? ' is-active' : ''}`}
                  style={{ height: 'auto', padding: '4px 8px', whiteSpace: 'normal' }}
                  onMouseDown={(e) => e.preventDefault()} onClick={() => pilih(a)}>
                  {`[${a.kode}] - ${a.uraian}`} <span style={{ color: 'var(--text-secondary)' }}>({a.satuan})</span>
                  <span className={`badge ${p.sumber(a) === 'custom' ? 'warn' : 'ok'} ml-1`}>{p.sumber(a) === 'custom' ? 'Custom' : 'Resmi'}</span>
                </button>
              ))}
              {tawarBaru && (
                <button type="button" role="option" aria-selected={false} className="btn btn-sm justify-start"
                  onMouseDown={(e) => e.preventDefault()} onClick={() => setJendela(namaBaru)}>{`Buat analisa baru "${namaBaru}"`}</button>
              )}
            </div>
          )}
          {tetap ? <p className="form-ket mt-1">Masuk ke {tetap}</p> : (
            <>
              <input className="input mt-1" aria-label={`Kelompok item baru ${di}`} list={`kel-${idSaran}`} value={kelompok} disabled={proses}
                placeholder={uraian.trim() ? `Kelompok: ${kelompokOtomatis(uraian)}` : 'Kelompok (ditebak dari uraian)'}
                onChange={(e) => setKelompok(e.target.value)} onKeyDown={tombol} />
              <datalist id={`kel-${idSaran}`}>{pilihanKelompok.map((n) => <option key={n} value={n} />)}</datalist>
            </>
          )}
          {jendela !== null && (
            <JendelaAnalisa uraianAwal={jendela} daerah={p.daerah} tahun={p.tahun} pustakaAcuan={p.pustakaAcuan}
              kodeCustom={p.ahsp.filter((a) => p.sumber(a) === 'custom').map((a) => a.kode)}
              onTutup={() => setJendela(null)}
              onSimpan={(a) => { setJendela(null); pilih(a) }} />
          )}
        </td>
        <td className="p-2 align-top">
          {analisa ? <span className="block py-2">{analisa.satuan}</span> : (
            <PilihSatuan jenis="pekerjaan" aria-label={`Satuan item baru ${di}`} value={satuanTeks} disabled={proses}
              onChange={setSatuanTeks} onKeyDown={tombol} />
          )}
        </td>
        <td className="p-2 align-top">
          <input ref={refVolume} className="input num" inputMode="decimal" aria-label={`Volume item baru ${di}`} placeholder="0" value={volumeTeks}
            aria-invalid={volume === null || undefined} disabled={proses} onChange={(e) => setVolumeTeks(e.target.value)} onKeyDown={tombol} />
        </td>
        <td className="p-2 align-top">
          {analisa ? <span className="block py-2 text-right text-sm" style={{ color: 'var(--text-secondary)' }}>dari analisa</span> : (
            <InputRupiah aria-label={`Harga satuan item baru ${di}`} placeholder="Rp 0" value={hargaTeks}
              aria-invalid={(!!hargaTeks.trim() && harga === null) || undefined} disabled={proses} onChange={(e) => setHargaTeks(e.target.value)} onKeyDown={tombol} />
          )}
        </td>
        <td className="p-2 num align-top" data-testid={`jumlah-baru-${p.menuId}`}>{jumlah === null ? '—' : rp(jumlah)}</td>
        <td />
        <td className="p-2 align-top">
          <button type="button" className="btn btn-sm" aria-label={`Tambah item ke ${tetap ? jalurKelompok(tetap).at(-1) : p.namaMenu}`} disabled={proses || !uraian.trim()} onClick={() => void simpan()}>
            {proses ? 'Menyimpan…' : 'Tambah'}
          </button>
        </td>
      </tr>
      {galat && <tr><td /><td colSpan={p.kolom - 1} className="px-2 pb-2"><p className="field-error" role="alert">{galat}</p></td></tr>}
    </>
  )
}
