// Tabel RAB seperti lembar Excel: ketik langsung di sel, Enter turun, Tab ke kanan, panah berpindah, Ctrl+V banyak
// baris, Ctrl+Z urungkan. Baris kosong di akhir tiap judul dan di paling bawah untuk menambah; jenisnya dipilih di kolom
// No sebelum mengetik, dan bisa diganti nanti dari menu ⋮.
// Aturan perubahan ada di lembar-core.ts, penyimpanan di useLembarRab.ts.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronRight, EllipsisVertical } from 'lucide-react'
import { angkaRupiah, formatRupiah, satuanTampil } from '../../lib/format'
import { Dialog } from '../../layout/Dialog'
import { useToast } from '../../layout/Toast'
import type { HasilRab } from './ahsp-core'
import { susunAnalisa } from './analisa-core'
import type { AhspLengkap } from './api-pustaka'
import { bulatkan, desDb, formatDesTetap, keTeksDb, parseDesKetik } from './desimal'
import { DialogRuang } from './DialogRuang'
import { JendelaAnalisa } from './JendelaAnalisa'
import {
  bacaPapanKlip, bolehSub, hapusBaris, isiBlok, jadikan, namaBaris, pindahBaris, susunTampilan, tambahBaris, tanpaAnalisa, tempel, ujungJudul, ubahItem, ubahNama, ubahRuang,
  type BarisItem, type BarisTampil, type JenisPilihan, type KolomTempel, type Lembar, type Ubahan,
} from './lembar-core'
import { JENIS, MenuBaris, type AksiBaris } from './MenuBaris'
import { PilihAnalisa, type SumberAnalisa } from './PilihAnalisa'
import { keBarisRab } from './rab-data'
import { LABEL_KATEGORI } from './rab-tabel-core'
import { TabelAnalisa } from './TabelAnalisa'
import type { LembarRabHidup } from './useLembarRab'

type Kolom = 'no' | 'uraian' | 'volume' | 'harga'
const URUT: Kolom[] = ['no', 'uraian', 'volume', 'harga']
/** Id baris kosong di paling bawah, dan di akhir isi satu judul. */
const BAWAH = '+'
const akhirJudul = (idJudul: string) => `+${idJudul}`
const sel = (id: string, k: Kolom) => `${id}|${k}`
const IKON = { 'aria-hidden': true, strokeWidth: 1.75, size: 15 } as const
type Arah = 'atas' | 'bawah' | 'kiri' | 'kanan'
const volumeKetik = (teks: string) => { const v = parseDesKetik(teks); return v === null || v < 0n ? null : keTeksDb(bulatkan(v, 4)) }

export function LembarRab({ hidup, hasil, bolehUbah, dariBackup, semuaAhsp, ahsp, sumber, daerah, tahun, pustakaAcuan, tampilKode }: {
  hidup: LembarRabHidup
  hasil: HasilRab
  bolehUbah: boolean
  /** Item yang volumenya dihitung dari backup volume (tidak diketik langsung). */
  dariBackup: Set<string>
  /** Semua analisa kantor (untuk menampilkan kode) dan yang boleh dipilih di proyek ini. */
  semuaAhsp: AhspLengkap[]
  ahsp: AhspLengkap[]
  sumber: (a: AhspLengkap) => SumberAnalisa
  daerah: string
  tahun: number
  pustakaAcuan: string | null
  tampilKode: boolean
}) {
  const { lembar, tampil: data, terapkan, urungkan } = hidup
  const toast = useToast()
  const proyekId = data.proyek.id
  const [lipat, setLipat] = useState<Set<string>>(new Set())
  const [edit, setEdit] = useState<{ id: string; kolom: 'uraian' | 'volume'; awal?: string } | null>(null)
  const [sisip, setSisip] = useState<string | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [pilih, setPilih] = useState<string | null>(null)
  const [rincian, setRincian] = useState<string | null>(null)
  const [ruang, setRuang] = useState<string | null>(null)
  const [baru, setBaru] = useState<{ item: string; uraian: string } | null>(null)
  const elemen = useRef(new Map<string, HTMLElement>())
  const mintaFokus = useRef<string | null>(null)
  const [, segarkan] = useState(0)
  const pasang = (k: string) => (e: HTMLElement | null) => { if (e) elemen.current.set(k, e); else elemen.current.delete(k) }
  const fokus = useCallback((k: string | null) => { mintaFokus.current = k; segarkan((n) => n + 1) }, [])
  useLayoutEffect(() => {
    const e = mintaFokus.current ? elemen.current.get(mintaFokus.current) : undefined
    if (e) { mintaFokus.current = null; e.focus() }
  })

  const jumlahItem = useMemo(() => new Map(hasil.baris.map((h) => [h.id, h.jumlah ?? 0n])), [hasil])
  const hasilPer = useMemo(() => new Map(hasil.baris.map((h) => [h.id, h])), [hasil])
  const baris = useMemo(() => susunTampilan(lembar, jumlahItem), [lembar, jumlahItem])
  const terlihat = baris.filter((b) => b.baris.jenis === 'ruang' || !lipat.has(b.ruang))
  const ujung = useMemo(() => ujungJudul(lembar), [lembar])
  const ahspPer = useMemo(() => new Map(semuaAhsp.map((a) => [a.id, a])), [semuaAhsp])
  const barisId = (id: string | null) => (id === null ? undefined : lembar.find((b) => b.id === id))
  const jumlahKolom = tampilKode ? 7 : 6

  /** Baris kosong yang menyambung isi judul tempat baris `id` berada; null bila judul itu hanya berisi sub judul. */
  const kosongUntuk = (l: Lembar, id: string): string | null => {
    let i = l.findIndex((b) => b.id === id)
    while (l[i + 1]?.jenis === 'item') i++
    if (i === l.length - 1) return BAWAH
    const kepala = ujungJudul(l).get(l[i].id)
    return kepala ? akhirJudul(kepala.id) : null
  }
  /** Sel berikutnya ke arah tertentu; melewati baris yang tidak punya kolom itu. */
  const tetangga = (l: Lembar, id: string, kolom: Kolom, arah: Arah): string | null => {
    const xs: { id: string; item: boolean; kosong?: boolean }[] = []
    const ujungnya = ujungJudul(l)
    let r = ''
    for (const b of l) {
      if (b.jenis === 'ruang') r = b.id
      if (b.jenis === 'ruang' || !lipat.has(r)) xs.push({ id: b.id, item: b.jenis === 'item' })
      const kepala = ujungnya.get(b.id)
      if (kepala && !lipat.has(r)) xs.push({ id: akhirJudul(kepala.id), item: false, kosong: true })
    }
    if (arah === 'kiri' || arah === 'kanan') {
      const k = URUT[URUT.indexOf(kolom) + (arah === 'kanan' ? 1 : -1)]
      return k && (k === 'no' || k === 'uraian' || xs.find((x) => x.id === id)?.item) ? sel(id, k) : null
    }
    const d = arah === 'bawah' ? 1 : -1
    let i = id === BAWAH ? xs.length : xs.findIndex((x) => x.id === id)
    for (i += d; i >= 0 && i < xs.length; i += d) if (xs[i].item || kolom === 'uraian' || (kolom === 'no' && !xs[i].kosong)) return sel(xs[i].id, kolom)
    return i >= xs.length ? sel(BAWAH, 'uraian') : null
  }

  /** Simpan isi sel; mengembalikan pesan galat bila tidak terbaca. */
  const simpanSel = (id: string, kolom: 'uraian' | 'volume', teks: string, arah: Arah | null): string | null => {
    let u: Ubahan | null = null
    if (kolom === 'volume') {
      const v = volumeKetik(teks)
      if (v === null) return 'Angka tidak terbaca'
      u = ubahItem(lembar, id, { volume: v })
    } else u = ubahNama(lembar, id, teks)
    if (u) terapkan(u)
    setEdit(null)
    if (arah) { const idKini = u?.fokus ?? id; fokus(tetangga(u?.lembar ?? lembar, idKini, kolom, arah) ?? sel(idKini, kolom)) }
    return null
  }
  /** `arah` null = keluar dari baris kosong: tersimpan tanpa merebut fokus. */
  const tambah = (setelah: string | null, teks: string, arah: 'bawah' | 'kanan' | null, jenis: JenisPilihan) => {
    const u = tambahBaris(lembar, setelah, teks, jenis)
    if (!u) return
    terapkan(u)
    if (!arah) { setSisip(null); return }
    if (arah === 'kanan' && u.lembar.find((b) => b.id === u.fokus)?.jenis === 'item') { setSisip(null); fokus(sel(u.fokus!, 'volume')) }
    else lanjut(u.lembar, u.fokus!)
  }
  /** Siap mengetik tepat di bawah baris `id`: di baris kosong judulnya bila itu baris terakhir, selain itu disisipkan. */
  const lanjut = (l: Lembar, id: string) => {
    const kosong = l[l.findIndex((b) => b.id === id) + 1]?.jenis === 'item' ? null : kosongUntuk(l, id)
    setSisip(kosong ? null : id)
    fokus(sel(kosong ?? 'sisip', 'uraian'))
  }
  /** true = ditangani sebagai tempelan banyak sel. */
  const tempelkan = (e: ClipboardEvent, id: string | null, kolom: KolomTempel, setelah: string | null = null): boolean => {
    const klip = bacaPapanKlip(e.clipboardData.getData('text/plain'))
    if (!klip.length || (klip.length === 1 && klip[0].length === 1 && e.target instanceof HTMLInputElement)) return false
    e.preventDefault()
    if (!bolehUbah) return true
    const lindungi = kolom === 'volume' && id !== null ? klip.length : 0
    if (lindungi && lembar.slice(lembar.findIndex((b) => b.id === id)).filter((b) => b.jenis === 'item').slice(0, klip.length).some((b) => dariBackup.has(b.id))) {
      toast.tampilkan({ teks: 'Sebagian volume berasal dari backup volume, jadi tidak bisa ditimpa di sini', durasi: 5000 })
      return true
    }
    const t = tempel(lembar, id, kolom, klip, setelah)
    if (!t) return true
    terapkan(t)
    setEdit(null)
    setSisip(null)
    toast.tampilkan({ teks: `${t.baris} baris ditempel${t.dilewati ? `, ${t.dilewati} isian tidak terbaca` : ''}`, aksi: { label: 'Urungkan', jalankan: () => urungRef.current() }, durasi: 5000 })
    return true
  }
  // Toast memanggil versi terbaru, bukan versi saat toast dibuat
  const urungRef = useRef(urungkan)
  useEffect(() => { urungRef.current = urungkan })

  const adaIsi = (b: BarisItem) => desDb(b.volume) !== 0n || b.ahsp_id !== null || !!b.harga_manual || dariBackup.has(b.id)
  const aksiMenu = (id: string, a: AksiBaris) => {
    setMenu(null)
    const b = barisId(id)
    if (!b) return
    const nama = namaBaris(b)
    if (a === 'rincian') return setRuang(id)
    if (a === 'analisa') return setRincian(id)
    if (a === 'sisip') { setLipat((x) => { const y = new Set(x); y.delete(baris.find((t) => t.baris.id === id)?.ruang ?? ''); return y }); return lanjut(lembar, id) }
    if (a === 'hapus') {
      const n = isiBlok(lembar, id)
      const cadangan = b.jenis === 'item' && dariBackup.has(id) ? ' Hitungan backup volumenya ikut terhapus.' : ''
      if (!window.confirm(n ? `Hapus "${nama}" beserta ${n} item di dalamnya?` : `Hapus "${nama}" dari RAB?${cadangan}`)) return
      const u = hapusBaris(lembar, id)
      if (u) {
        terapkan(u)
        fokus(u.fokus ? sel(u.fokus, 'uraian') : sel(BAWAH, 'uraian'))
        toast.tampilkan({ teks: `${nama} dihapus`, aksi: { label: 'Urungkan', jalankan: () => urungRef.current() }, durasi: 6000 })
      }
      return
    }
    if (a === 'naik' || a === 'turun') {
      const u = pindahBaris(lembar, id, a === 'naik' ? -1 : 1)
      if (u) { terapkan(u); fokus(sel(u.fokus ?? id, 'no')) }
      return
    }
    if (b.jenis === 'item' && adaIsi(b) && !window.confirm(`Jadikan "${nama}" ${a.jadikan === 'sub' ? 'sub judul' : a.jadikan}? Volume dan analisanya dihapus.`)) return
    const u = jadikan(lembar, id, a.jadikan)
    if (u) { terapkan(u); fokus(u.fokus ? sel(u.fokus, 'uraian') : null) }
  }

  const tombolSel = (id: string, kolom: Kolom) => (e: KeyboardEvent<HTMLElement>) => {
    const arah = ({ ArrowUp: 'atas', ArrowDown: 'bawah', ArrowLeft: 'kiri', ArrowRight: 'kanan' } as Record<string, Arah>)[e.key]
    if (arah) { e.preventDefault(); const t = tetangga(lembar, id, kolom, arah); if (t) fokus(t); return }
    if (!bolehUbah || (kolom !== 'uraian' && kolom !== 'volume') || (kolom === 'volume' && dariBackup.has(id))) return
    if (e.key === 'F2') { e.preventDefault(); setEdit({ id, kolom }) }
    else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setEdit({ id, kolom, awal: e.key }) }
  }
  const tombolTabel = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !(e.target instanceof HTMLInputElement && e.target.value)) { e.preventDefault(); if (bolehUbah) urungkan() }
  }

  const barisKosong = (kunci: string, setelah: string | null, judul?: string) => (
    <BarisKosong key={kunci} kolom={jumlahKolom} pasang={pasang(sel(kunci, 'uraian'))} label={kunci === 'sisip' ? 'baris sisipan' : judul ? `baris baru di ${judul}` : 'baris baru'} sela={!!judul}
      pertama={!lembar.length} bolehSub={bolehSub(lembar, setelah)} placeholder={judul ? `Tambah item di ${judul}` : 'Ketik pekerjaan berikutnya'}
      onTambah={(t, arah, jenis) => tambah(setelah, t, arah, jenis)} onTempel={(e) => tempelkan(e, null, 'uraian', setelah)}
      onPindah={(arah) => { const t = kunci === 'sisip' ? (arah === 'atas' ? sel(setelah!, 'uraian') : null) : tetangga(lembar, kunci, 'uraian', arah); if (t) fokus(t) }}
      onBatal={kunci === 'sisip' ? () => { setSisip(null); fokus(sel(setelah!, 'uraian')) } : undefined}
      onTinggal={kunci === 'sisip' ? () => setSisip(null) : undefined} />
  )

  const satuBaris = (t: BarisTampil) => {
    const b = t.baris
    const nama = namaBaris(b)
    const selNo = (
      <td className="p-0 sel-no">
        {bolehUbah ? (
          <button type="button" ref={pasang(sel(b.id, 'no'))} className="sel" aria-label={`Menu baris ${t.nomor} ${nama}`} aria-haspopup="menu" aria-expanded={menu === b.id}
            onClick={() => setMenu(b.id)} onKeyDown={tombolSel(b.id, 'no')}>
            <span className="sel-nomor">{t.nomor}</span><EllipsisVertical {...IKON} className="sel-titik" />
          </button>
        ) : <span className="sel">{t.nomor}</span>}
      </td>
    )
    const selUraian = (isi: string, tambahan?: ReactNode) => (edit?.id === b.id && edit.kolom === 'uraian' ? (
      <IsianSel label={`Uraian ${nama}`} nilai={edit.awal ?? isi} pilihSemua={edit.awal === undefined}
        onSimpan={(v, arah) => simpanSel(b.id, 'uraian', v, arah)} onBatal={() => { setEdit(null); fokus(sel(b.id, 'uraian')) }}
        onTempel={(e) => (b.jenis === 'item' ? tempelkan(e, b.id, 'uraian') : false)} />
    ) : bolehUbah ? (
      <button type="button" ref={pasang(sel(b.id, 'uraian'))} className="sel kiri" aria-label={`Uraian ${nama}`} onClick={() => setEdit({ id: b.id, kolom: 'uraian' })} onKeyDown={tombolSel(b.id, 'uraian')}
        onPaste={(e) => { if (b.jenis === 'item') tempelkan(e, b.id, 'uraian') }}>{isi}{tambahan}</button>
    ) : <span className="sel kiri">{isi}{tambahan}</span>)

    if (b.jenis !== 'item') {
      const ruangnya = b.jenis === 'ruang'
      return (
        <tr key={b.id} className={ruangnya ? 'baris-ruang' : 'baris-judul'} data-tingkat={ruangnya ? undefined : b.tingkat} aria-label={nama}>
          {selNo}
          {tampilKode && <td />}
          <th scope="row" className="p-0 kiri">
            <div className={`flex items-stretch${ruangnya ? ' isi-ruang' : ''}`} style={ruangnya ? undefined : { paddingLeft: `${(b.tingkat - 1) * 1.25}rem` }}>
              {ruangnya && (
                <button type="button" className="sel-lipat" aria-expanded={!lipat.has(b.id)} aria-label={`${lipat.has(b.id) ? 'Buka' : 'Lipat'} ${nama}`}
                  onClick={() => setLipat((x) => { const y = new Set(x); if (y.has(b.id)) y.delete(b.id); else y.add(b.id); return y })}>
                  {lipat.has(b.id) ? <ChevronRight {...IKON} /> : <ChevronDown {...IKON} />}
                </button>
              )}
              {ruangnya ? (
                <div className="flex flex-wrap grow min-w-0">
                  {selUraian(nama)}
                  {bolehUbah ? (
                    <button type="button" className="sel-ket sel-rincian" aria-haspopup="dialog" title="Ubah kategori, jumlah, dan satuan" onClick={() => setRuang(b.id)}>
                      {LABEL_KATEGORI[b.kategori]}, {b.jumlah} {b.satuan.toLowerCase()}<ChevronDown {...IKON} size={14} />
                    </button>
                  ) : <span className="sel-ket sel-rincian">{LABEL_KATEGORI[b.kategori]}, {b.jumlah} {b.satuan.toLowerCase()}</span>}
                </div>
              ) : selUraian(nama)}
            </div>
          </th>
          <td /><td /><td />
          <td className="kanan" data-testid={ruangnya ? `subtotal-${b.id}` : undefined}>{angkaRupiah(t.jumlah)}</td>
        </tr>
      )
    }
    const h = hasilPer.get(b.id)
    const a = b.ahsp_id ? ahspPer.get(b.ahsp_id) : undefined
    const kosong = tanpaAnalisa(b)
    const menunggu = hidup.menungguHarga.has(b.id)
    const kurang = !kosong && !menunggu && (h?.kurang.length ?? 0) > 0
    const vol = formatDesTetap(desDb(b.volume) ?? 0n)
    const isiHarga = menunggu ? <span className="belum-diisi">Menghitung</span>
      : kosong ? <>{!!b.harga_manual && <span>{angkaRupiah(b.harga_manual)}</span>}<span className="belum-diisi">Pilih analisa</span></>
        : kurang ? <span className="belum-diisi">Harga dasar belum ada</span> : <span>{angkaRupiah(h?.hargaSatuan)}</span>
    return (
      <tr key={b.id} aria-label={b.uraian}>
        {selNo}
        {tampilKode && <td className="text-xs" style={{ overflowWrap: 'anywhere' }}>{a?.kode ?? ''}</td>}
        <td className="p-0 kiri">
          {selUraian(b.uraian, kurang ? <span className="sel-ket belum-diisi">Harga belum ada: {h!.kurang.join(', ')}</span> : undefined)}
        </td>
        <td>{satuanTampil(b.satuan)}</td>
        <td className="p-0">
          {dariBackup.has(b.id) ? (
            <Link ref={pasang(sel(b.id, 'volume'))} to={`/proyek/${proyekId}/rab/backup`} className="sel" aria-label={`Volume ${b.uraian} dari backup volume`}
              title="Volume dihitung dari backup volume; ubah di sana" onKeyDown={tombolSel(b.id, 'volume')}><span>{vol}</span><span className="sel-ket">dari backup</span></Link>
          ) : edit?.id === b.id && edit.kolom === 'volume' ? (
            <IsianSel label={`Volume ${b.uraian}`} angka nilai={edit.awal ?? (vol === '0,00' ? '' : vol.replace(/\./g, ''))} pilihSemua={edit.awal === undefined}
              onSimpan={(v, arah) => (v.trim() ? simpanSel(b.id, 'volume', v, arah) : simpanSel(b.id, 'volume', '0', arah))} onBatal={() => { setEdit(null); fokus(sel(b.id, 'volume')) }}
              onTempel={(e) => tempelkan(e, b.id, 'volume')} />
          ) : bolehUbah ? (
            <button type="button" ref={pasang(sel(b.id, 'volume'))} className="sel" aria-label={`Volume ${b.uraian}`} onClick={() => setEdit({ id: b.id, kolom: 'volume' })}
              onKeyDown={tombolSel(b.id, 'volume')} onPaste={(e) => { tempelkan(e, b.id, 'volume') }}>{vol}</button>
          ) : <span className="sel">{vol}</span>}
        </td>
        <td className="p-0">
          {bolehUbah || !kosong ? (
            <button type="button" ref={pasang(sel(b.id, 'harga'))} className="sel sel-harga" aria-label={`Harga satuan ${b.uraian}`} aria-haspopup="dialog" aria-expanded={pilih === b.id}
              title={bolehUbah ? 'Pilih analisa' : 'Lihat rincian analisa'} onClick={() => (bolehUbah ? setPilih(b.id) : setRincian(b.id))} onKeyDown={tombolSel(b.id, 'harga')}>
              <span className="grow flex flex-col items-center">{isiHarga}</span><ChevronDown {...IKON} />
            </button>
          ) : <span className="sel">{isiHarga}</span>}
        </td>
        <td className="kanan">{menunggu || (kosong && !b.harga_manual) ? '' : angkaRupiah(h?.jumlah)}</td>
      </tr>
    )
  }

  const pakai = (id: string, a: AhspLengkap) => {
    setPilih(null)
    setBaru(null)
    const u = ubahItem(lembar, id, { ahsp_id: a.id, satuan: a.satuan, harga_manual: null })
    if (u) terapkan(u)
    fokus(sel(id, 'harga'))
  }
  const itemPilih = barisId(pilih)
  const itemRincian = data.item.find((i) => i.id === rincian)
  const barisMenu = barisId(menu)
  const barisRuang = barisId(ruang)
  const jangkar = (id: string, k: Kolom) => elemen.current.get(sel(id, k))
  const belum = data.item.filter((i) => tanpaAnalisa(i)).length

  return (
    <>
      <div className="lembar-gulir" onKeyDown={tombolTabel}>
        <table className="tabel tabel-rupiah lembar-rab" aria-label="Tabel RAB">
          <thead>
            <tr>
              <th scope="col" style={{ width: 56 }}>No</th>
              {tampilKode && <th scope="col" style={{ width: 110 }}>Kode</th>}
              <th scope="col" className="kiri">Uraian pekerjaan</th>
              <th scope="col" style={{ width: 80 }}>Satuan</th>
              <th scope="col" style={{ width: 110 }}>Volume</th>
              <th scope="col" style={{ width: 180 }}>Harga Satuan (Rp)</th>
              <th scope="col" className="kanan" style={{ width: 170 }}>Jumlah Harga (Rp)</th>
            </tr>
          </thead>
          <tbody>
            {terlihat.flatMap((t) => {
              const { id } = t.baris
              const kepala = bolehUbah && !lipat.has(t.ruang) ? ujung.get(id) : undefined
              return [satuBaris(t), bolehUbah && sisip === id && barisKosong('sisip', id), kepala && barisKosong(akhirJudul(kepala.id), id, kepala.nama)]
            })}
            {bolehUbah && barisKosong(BAWAH, null)}
            {!bolehUbah && !lembar.length && <tr><td colSpan={jumlahKolom} className="kiri">RAB belum diisi perencana.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="panel-kaki text-sm">
        <span>{data.item.length} item</span>
        {data.item.length > 0 && (belum ? <span className="belum-diisi">{belum} item belum ada analisa</span> : <span>Semua item sudah ada analisa</span>)}
        {bolehUbah && <span role="status" style={{ color: 'var(--text-secondary)' }}>{hidup.menyimpan ? 'Menyimpan' : hidup.kotor ? 'Belum tersimpan' : hidup.bisaUrung ? 'Tersimpan' : ''}</span>}
        <span className="ml-auto">Jumlah sebelum PPN <strong className="num" data-testid="total-rab">{formatRupiah(Number(hasil.total))}</strong></span>
      </div>

      {menu && barisMenu && jangkar(menu, 'no') && (
        <MenuBaris jangkar={jangkar(menu, 'no')!} lembar={lembar} baris={barisMenu} adaAnalisa={barisMenu.jenis === 'item' && !tanpaAnalisa(barisMenu)}
          onAksi={(a) => aksiMenu(menu, a)} onTutup={() => { setMenu(null); fokus(sel(menu, 'no')) }} />
      )}
      {pilih && itemPilih?.jenis === 'item' && jangkar(pilih, 'harga') && (
        <PilihAnalisa jangkar={jangkar(pilih, 'harga')!} uraian={itemPilih.uraian} ahsp={ahsp} sumber={sumber} daerah={daerah} tahun={tahun}
          sekarang={itemPilih.ahsp_id ? ahspPer.get(itemPilih.ahsp_id) : undefined} onLihat={() => { setPilih(null); setRincian(pilih) }}
          onPilih={(a) => pakai(pilih, a)} onBuatBaru={(uraian) => { setPilih(null); setBaru({ item: pilih, uraian }) }}
          onTutup={() => { setPilih(null); fokus(sel(pilih, 'harga')) }} />
      )}
      {baru && (
        <JendelaAnalisa uraianAwal={baru.uraian} daerah={daerah} tahun={tahun} pustakaAcuan={pustakaAcuan} contoh={ahsp}
          kodeCustom={ahsp.filter((a) => sumber(a) === 'custom').map((a) => a.kode)} onSimpan={(a) => pakai(baru.item, a)} onTutup={() => { setBaru(null); fokus(sel(baru.item, 'harga')) }} />
      )}
      {itemRincian && (
        <Dialog judul={`Analisa ${itemRincian.uraian}`} onTutup={() => setRincian(null)}>
          {(() => {
            const a = itemRincian.ahsp_id ? ahspPer.get(itemRincian.ahsp_id) : undefined
            const k = keBarisRab([itemRincian], data.komponen)[0]
            return (
              <>
                {a && (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className={`badge ${sumber(a) === 'custom' ? 'info' : 'ok'}`}>{sumber(a) === 'custom' ? 'Analisa custom' : 'Analisa resmi'}</span>
                    <span className="mr-auto">{a.kode} · {a.uraian}</span>
                    {bolehUbah && <Link to={`/pustaka/${a.pustaka_id}`} className="btn btn-sm">Buka di halaman Analisa</Link>}
                  </div>
                )}
                <TabelAnalisa a={susunAnalisa(k.komponen, k.overhead ?? 0)} judul={itemRincian.uraian} satuan={itemRincian.satuan} />
              </>
            )
          })()}
        </Dialog>
      )}
      {barisRuang?.jenis === 'ruang' && (
        <DialogRuang ruang={barisRuang} onTutup={() => setRuang(null)} onSimpan={(u) => { setRuang(null); const x = ubahRuang(lembar, barisRuang.id, u); if (x) terapkan(x); fokus(sel(barisRuang.id, 'uraian')) }} />
      )}
    </>
  )
}

/** Isian di dalam sel: Enter turun, Tab ke kanan, Esc batal; keluar sel menyimpan. */
function IsianSel(p: {
  label: string; nilai: string; angka?: boolean; pilihSemua: boolean
  onSimpan: (teks: string, arah: Arah | null) => string | null; onBatal: () => void; onTempel: (e: ClipboardEvent) => boolean
}) {
  const [teks, setTeks] = useState(p.nilai)
  const [galat, setGalat] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)
  const selesai = useRef(false)
  const toast = useToast()
  const awal = useRef(p.pilihSemua)
  useLayoutEffect(() => { ref.current?.focus(); if (awal.current) ref.current?.select() }, [])
  const kirim = (arah: Arah | null) => {
    if (selesai.current) return
    selesai.current = true
    const g = p.onSimpan(teks, arah)
    if (!g) return
    if (arah) { selesai.current = false; setGalat(g) } else { toast.tampilkan({ teks: `${g}, perubahan dibatalkan`, durasi: 4000 }); p.onBatal() }
  }
  return (
    <>
      <input ref={ref} className={`sel sel-isian${p.angka ? '' : ' kiri'}`} aria-label={p.label} inputMode={p.angka ? 'decimal' : undefined} autoComplete="off" value={teks} aria-invalid={!!galat}
        onChange={(e) => { setTeks(e.target.value); setGalat(null) }} onBlur={() => kirim(null)}
        onPaste={(e) => { if (p.onTempel(e)) selesai.current = true }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          const arah = e.key === 'Enter' || e.key === 'ArrowDown' ? 'bawah' : e.key === 'ArrowUp' ? 'atas' : e.key === 'Tab' ? (e.shiftKey ? 'kiri' : 'kanan') : null
          if (arah) { e.preventDefault(); kirim(arah) }
          if (e.key === 'Escape') { e.preventDefault(); selesai.current = true; p.onBatal() }
        }} />
      {galat && <span className="field-error block px-2 pb-1" role="alert">{galat}</span>}
    </>
  )
}

const PENDEK: Record<JenisPilihan, string> = { ruang: 'Ruang', judul: 'Judul', sub: 'Sub', item: 'Item' }

/** Baris kosong: pilih jenisnya di kolom No (bila bukan item), ketik, Enter. Tersimpan juga saat fokus keluar dari barisnya. */
function BarisKosong(p: {
  kolom: number; label: string; placeholder: string; pasang: (e: HTMLElement | null) => void
  /** Baris di akhir isi satu judul, tampil lebih ringkas. */
  sela: boolean
  /** RAB masih kosong: yang diketik pasti ruang. */
  pertama: boolean
  bolehSub: boolean
  onTambah: (teks: string, arah: 'bawah' | 'kanan' | null, jenis: JenisPilihan) => void; onTempel: (e: ClipboardEvent) => boolean; onPindah: (arah: 'atas' | 'bawah') => void
  onBatal?: () => void; onTinggal?: () => void
}) {
  const [teks, setTeks] = useState('')
  const [jenis, setJenis] = useState<JenisPilihan>('item')
  const isian = useRef<HTMLInputElement | null>(null)
  const pilihan = useRef<HTMLSelectElement>(null)
  const pakaiMouse = useRef(false)
  const kirim = (arah: 'bawah' | 'kanan' | null) => { const t = teks; setTeks(''); setJenis('item'); p.onTambah(t, arah, jenis) }
  const nama = JENIS.find(([j]) => j === jenis)![1].toLowerCase()
  return (
    <tr className={`baris-kosong${p.sela ? ' is-sela' : ''}`} onBlur={(e) => {
      if (e.currentTarget.contains(e.relatedTarget)) return
      if (teks.trim()) kirim(null)
      else { setJenis('item'); p.onTinggal?.() }
    }}>
      <td className="p-0">
        {!p.pertama && (
          <span className={`sel-jenis${jenis === 'item' ? '' : ' is-active'}`}>
            <span aria-hidden="true">{PENDEK[jenis]}</span><ChevronDown {...IKON} size={12} />
            <select ref={pilihan} aria-label={`Jenis ${p.label}`} title="Jenis baris" value={jenis} onPointerDown={() => { pakaiMouse.current = true }}
              onChange={(e) => { setJenis(e.target.value as JenisPilihan); if (pakaiMouse.current) isian.current?.focus() }}
              onKeyDown={(e) => {
                pakaiMouse.current = false
                if (e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); isian.current?.focus() }
              }}>
              {JENIS.map(([j, n]) => <option key={j} value={j} disabled={j === 'sub' && !p.bolehSub}>{n}</option>)}
            </select>
          </span>
        )}
      </td>
      {p.kolom === 7 && <td />}
      <td className="p-0 kiri">
        <input ref={(e) => { isian.current = e; p.pasang(e) }} className="sel sel-isian kiri" aria-label={`Uraian ${p.label}`} autoComplete="off" value={teks} onChange={(e) => setTeks(e.target.value)}
          placeholder={p.pertama || jenis === 'ruang' ? 'Ketik nama ruang, misal Ruang Kelas 1' : jenis === 'item' ? p.placeholder : `Ketik nama ${nama}`}
          onPaste={(e) => { if (p.onTempel(e)) setTeks('') }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') { e.preventDefault(); if (teks.trim()) kirim('bawah') }
            else if (e.key === 'Tab' && !e.shiftKey && teks.trim()) { e.preventDefault(); kirim('kanan') }
            else if (e.key === 'ArrowLeft' && !teks) { e.preventDefault(); pakaiMouse.current = false; pilihan.current?.focus() }
            else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !teks) { e.preventDefault(); p.onPindah(e.key === 'ArrowUp' ? 'atas' : 'bawah') }
            else if (e.key === 'Escape') { e.preventDefault(); if (teks || jenis !== 'item') { setTeks(''); setJenis('item') } else p.onBatal?.() }
          }} />
      </td>
      <td /><td /><td /><td />
    </tr>
  )
}
