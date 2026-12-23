// RAB satu tabel ala RumpakaSupervisor: menu (A) → judul (I) → sub judul (a) → judul kecil (a.1) → item (1).
// Tombol + di tiap tingkat menambah judul/sub judul/item langsung di tabel; angka diubah langsung di sel; kode analisa di kolom sendiri.
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import type { RabItem } from '../../lib/db-types'
import { formatRupiah } from '../../lib/format'
import { SelAngka } from '../../lib/SelAngka'
import type { HasilRab } from './ahsp-core'
import { analisaTerpakai } from './analisa-core'
import type { AhspLengkap } from './api-pustaka'
import { hapusItem, hapusMenu, pindahUrutan, type DataRab } from './api-rab'
import { formatDes } from './desimal'
import { JENIS_PEKERJAAN, kelompokItem } from './kelompok-core'
import { PilihAhsp } from './PilihAhsp'
import { TabelAnalisa } from './TabelAnalisa'
import { desKeAngka, jalurKelompok, PEMISAH_KELOMPOK, susunTabelRab } from './rab-tabel-core'

const rp = (n: bigint | null) => (n === null ? '—' : formatRupiah(Number(n)).replace(/^Rp\s?/, ''))
const persen = (n: number) => `${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`
const IKON = { 'aria-hidden': true, strokeWidth: 1.75, size: 15 } as const

export function TabelRab(p: {
  data: DataRab
  hasil: HasilRab
  bolehUbah: boolean
  /** Item yang volumenya dihitung dari backup volume rencana (tidak diketik langsung). */
  dariBackup: Set<string>
  ahsp: AhspLengkap[]
  sumber: (a: AhspLengkap) => 'resmi' | 'custom'
  jalankan: (f: () => Promise<void>) => Promise<boolean>
  /** Simpan perubahan satu baris dan tawarkan Urungkan; true bila tersimpan. */
  simpanSebaris: (i: RabItem, label: string, ubah: Partial<RabItem>) => Promise<boolean>
  onUbahVolume: (i: RabItem, teks: string) => Promise<boolean>
  onUbahHarga: (i: RabItem, teks: string) => Promise<boolean>
  /** Baris isian item baru: di akhir menu, atau di judul/sub judul tertentu (`kelompok` = jalurnya). */
  barisTambah?: (menuId: string, namaMenu: string, kolom: number, kelompok?: string) => ReactNode
  /** Baris tambahan di akhir tabel (mis. isian menu baru). */
  barisAkhir?: (kolom: number) => ReactNode
}) {
  const { data, hasil, bolehUbah } = p
  const [lihat, setLihat] = useState<string | null>(null)
  const [ubah, setUbah] = useState<string | null>(null)
  // Judul/sub judul baru yang belum berisi item, dan kelompok yang sedang dibuka baris tambahnya.
  const [bakal, setBakal] = useState<{ menuId: string; jalur: string }[]>([])
  const [tambahDi, setTambahDi] = useState<{ menuId: string; jalur: string } | null>(null)
  const [judulBaru, setJudulBaru] = useState<{ menuId: string; induk: string | null; tingkat: 1 | 2 | 3 } | null>(null)
  const baris = useMemo(() => susunTabelRab(data.menu, data.item, hasil, bolehUbah, { bakal, tambahDi }), [data.menu, data.item, hasil, bolehUbah, bakal, tambahDi])
  const tambahJudul = (menuId: string, induk: string | null, nama: string) => {
    const t = nama.trim().replace(/›/g, '-')
    if (!t) return
    // Kolom kelompok di database maksimal 80 huruf untuk seluruh jalur "Judul › Sub judul › Judul kecil"
    const jalur = (induk ? `${induk}${PEMISAH_KELOMPOK}${t}` : t).slice(0, 80)
    setBakal((xs) => [...xs, { menuId, jalur }])
    setTambahDi({ menuId, jalur })
    setJudulBaru(null)
  }
  const isianJudul = (menuId: string, induk: string | null, tingkat: 1 | 2 | 3) => judulBaru?.menuId === menuId && judulBaru.induk === induk && (
    <tr className="baris-tambah">
      <td className="p-2"><Plus {...IKON} /></td><td />
      <td className="p-2" colSpan={kolom - 2}>
        <IsianJudul label={tingkat === 1 ? `Nama judul baru di ${menuPer.get(menuId)?.nama ?? ''}` : `Nama ${tingkat === 2 ? 'sub judul' : 'judul kecil'} baru di ${jalurKelompok(induk ?? '').at(-1)}`}
          maks={80 - (induk ? induk.length + PEMISAH_KELOMPOK.length : 0)}
          onSimpan={(n) => tambahJudul(menuId, induk, n)} onBatal={() => setJudulBaru(null)} />
      </td>
    </tr>
  )
  const itemPer = new Map(data.item.map((i) => [i.id, i]))
  const hasilPer = new Map(hasil.baris.map((h) => [h.id, h]))
  const ahspPer = new Map(p.ahsp.map((a) => [a.id, a]))
  const analisaPer = useMemo(() => {
    const m = new Map<string, ReturnType<typeof analisaTerpakai>[number]>()
    for (const a of analisaTerpakai(data.item, data.komponen)) for (const id of a.itemIds) m.set(id, a)
    return m
  }, [data.item, data.komponen])
  const kolom = bolehUbah ? 9 : 8
  const menuPer = new Map(data.menu.map((m) => [m.id, m]))

  return (
    <div className="card p-0 overflow-x-auto">
      <table className="tabel-rab w-full text-sm" style={{ minWidth: 900 }} aria-label="Tabel RAB">
        <thead>
          <tr style={{ background: 'var(--bg-table-head)' }}>
            <th scope="col" className="p-2 text-left" style={{ width: '5%' }}>No</th>
            <th scope="col" className="p-2 text-left" style={{ width: '9%' }}>Kode</th>
            <th scope="col" className="p-2 text-left">Uraian pekerjaan</th>
            <th scope="col" className="p-2 text-left" style={{ width: '6%' }}>Sat</th>
            <th scope="col" className="p-2 text-right" style={{ width: '10%' }}>Volume</th>
            <th scope="col" className="p-2 text-right" style={{ width: '13%' }}>Harga satuan</th>
            <th scope="col" className="p-2 text-right" style={{ width: '13%' }}>Jumlah</th>
            <th scope="col" className="p-2 text-right" style={{ width: '7%' }}>Bobot</th>
            {bolehUbah && <th scope="col" className="p-2" style={{ width: '9%' }}>Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {baris.map((b) => {
            if (b.jenis === 'menu') {
              const m = menuPer.get(b.id)!
              return (
                <Fragment key={`m-${b.id}`}>
                <tr className="baris-menu" aria-label={b.judul}>
                  <td className="p-2 font-semibold">{b.nomor}</td>
                  <td />
                  <th scope="row" className="p-2 text-left font-semibold">
                    {b.judul}
                    {bolehUbah && <button type="button" className="btn btn-sm btn-ghost ml-2" aria-label={`Tambah judul di ${m.nama}`} onClick={() => setJudulBaru({ menuId: m.id, induk: null, tingkat: 1 })}><Plus {...IKON} /> Judul</button>}
                  </th>
                  <td /><td /><td />
                  <td className="p-2 num font-semibold" data-testid={`subtotal-${b.id}`}>{rp(b.jumlah)}</td>
                  <td className="p-2 num font-semibold">{persen(b.bobot)}</td>
                  {bolehUbah && (
                    <td className="p-2 whitespace-nowrap">
                      <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Naikkan menu ${m.nama}`} onClick={() => void p.jalankan(() => pindahUrutan(data.menu, m.id, -1, 'rab_menu'))}><ArrowUp {...IKON} /></button>
                      <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Turunkan menu ${m.nama}`} onClick={() => void p.jalankan(() => pindahUrutan(data.menu, m.id, 1, 'rab_menu'))}><ArrowDown {...IKON} /></button>
                      <button type="button" className="btn btn-icon btn-sm btn-ghost btn-danger" aria-label={`Hapus menu ${m.nama}`}
                        onClick={() => { if (window.confirm(`Hapus menu "${m.nama}" beserta semua barisnya?`)) void p.jalankan(() => hapusMenu(m.id)) }}><Trash2 {...IKON} /></button>
                    </td>
                  )}
                </tr>
                {isianJudul(m.id, null, 1)}
                </Fragment>
              )
            }
            if (b.jenis === 'kelompok') {
              const anak = b.tingkat === 1 ? 'sub judul' : 'judul kecil'
              return (
                <Fragment key={`k-${b.kunci}`}>
                <tr className="baris-kelompok" aria-label={`${b.nomor} ${b.nama}`} data-tingkat={b.tingkat}>
                  <td className="p-2 font-semibold">{b.nomor}</td>
                  <td />
                  <th scope="row" className="p-2 text-left" style={{ paddingLeft: `${0.5 + (b.tingkat - 1) * 1.25}rem`, fontWeight: b.tingkat === 1 ? 600 : 500 }}>
                    {b.nama}
                    {bolehUbah && (
                      <span className="inline-flex flex-wrap gap-1 ml-2">
                        <button type="button" className="btn btn-sm btn-ghost" aria-label={`Tambah item di ${b.nama}`} onClick={() => setTambahDi({ menuId: b.menuId, jalur: b.jalur })}><Plus {...IKON} /> Item</button>
                        {b.tingkat < 3 && b.jalur.length <= 74 && <button type="button" className="btn btn-sm btn-ghost" aria-label={`Tambah ${anak} di ${b.nama}`}
                          onClick={() => setJudulBaru({ menuId: b.menuId, induk: b.jalur, tingkat: (b.tingkat + 1) as 2 | 3 })}><Plus {...IKON} /> {anak[0].toUpperCase() + anak.slice(1)}</button>}
                      </span>
                    )}
                  </th>
                  <td /><td /><td />
                  <td className="p-2 num font-semibold">{rp(b.jumlah)}</td>
                  <td />{bolehUbah && <td />}
                </tr>
                {isianJudul(b.menuId, b.jalur, (b.tingkat + 1) as 2 | 3)}
                </Fragment>
              )
            }
            if (b.jenis === 'tambah') {
              return <Fragment key={`t-${b.menuId}-${b.kelompok ?? ''}`}>{p.barisTambah?.(b.menuId, menuPer.get(b.menuId)?.nama ?? '', kolom, b.kelompok)}</Fragment>
            }
            const it = itemPer.get(b.id)!
            const h = hasilPer.get(b.id)!
            const lumpsum = it.harga_manual !== null
            const a = it.ahsp_id ? ahspPer.get(it.ahsp_id) : undefined
            const src = a ? p.sumber(a) : null
            return (
              <Fragment key={b.id}>
                <tr aria-label={it.uraian} className={ubah === b.id ? 'is-sorot' : undefined}>
                  <td className="p-2">{b.nomor}</td>
                  <td className="p-2 num text-xs" style={{ color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>{a?.kode ?? '—'}</td>
                  <td className="p-2" style={{ overflowWrap: 'anywhere' }}>
                    {it.uraian}
                    {h.kurang.length > 0 && <div><span className="badge warn">Harga belum ada: {h.kurang.join(', ')}</span></div>}
                    <div className="flex flex-wrap items-center gap-1 mt-0.5">
                      {!lumpsum && src && <span className={`badge ${src === 'custom' ? 'warn' : 'ok'}`}>{src === 'custom' ? 'AHSP custom' : 'AHSP resmi'}</span>}
                      {!lumpsum && analisaPer.get(b.id) && (
                        <button type="button" className="btn btn-sm btn-ghost" aria-label={`Lihat analisa ${it.uraian}`} aria-expanded={lihat === b.id}
                          onClick={() => setLihat(lihat === b.id ? null : b.id)}>Analisa</button>
                      )}
                    </div>
                  </td>
                  <td className="p-2">{it.satuan}</td>
                  <td className="p-2 text-right">
                    {p.dariBackup.has(b.id) ? (
                      <Link to={`/proyek/${data.proyek.id}/rab/backup`} aria-label={`Volume ${it.uraian} dari backup volume`} title="Volume dihitung dari backup volume; ubah di sana" className="num">
                        {formatDes(BigInt(Math.round(Number(it.volume) * 1e6)))} <span className="badge">backup</span>
                      </Link>
                    ) : (
                      <SelAngka nilai={formatDes(BigInt(Math.round(Number(it.volume) * 1e6)))} label={`Ubah volume ${it.uraian}`} nonaktif={!bolehUbah}
                        onSimpan={(t) => p.onUbahVolume(it, t)} />
                    )}
                  </td>
                  <td className="p-2 text-right">
                    {lumpsum ? (
                      <SelAngka nilai={rp(BigInt(it.harga_manual ?? 0))} mode="rupiah" label={`Ubah harga satuan ${it.uraian}`} nonaktif={!bolehUbah}
                        onSimpan={(t) => p.onUbahHarga(it, t)} />
                    ) : <span className="num" style={{ color: 'var(--text-secondary)' }}>{rp(h.hargaSatuan)}</span>}
                  </td>
                  <td className="p-2 num">{rp(h.jumlah)}</td>
                  <td className="p-2 num">{persen(desKeAngka(hasil.bobot[b.id]))}</td>
                  {bolehUbah && (
                    <td className="p-2 whitespace-nowrap">
                      <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Naikkan ${it.uraian}`} onClick={() => void p.jalankan(() => pindahUrutan(data.item.filter((i) => i.menu_id === it.menu_id), b.id, -1, 'rab_item'))}><ArrowUp {...IKON} /></button>
                      <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Turunkan ${it.uraian}`} onClick={() => void p.jalankan(() => pindahUrutan(data.item.filter((i) => i.menu_id === it.menu_id), b.id, 1, 'rab_item'))}><ArrowDown {...IKON} /></button>
                      <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Ubah ${it.uraian}`} aria-expanded={ubah === b.id} onClick={() => setUbah(ubah === b.id ? null : b.id)}><Pencil {...IKON} /></button>
                      <button type="button" className="btn btn-icon btn-sm btn-ghost btn-danger" aria-label={`Hapus ${it.uraian}`}
                        onClick={() => { if (window.confirm(`Hapus "${it.uraian}" dari RAB?`)) void p.jalankan(() => hapusItem(b.id)) }}><Trash2 {...IKON} /></button>
                    </td>
                  )}
                </tr>
                {lihat === b.id && analisaPer.get(b.id) && (
                  <tr><td colSpan={kolom} className="p-2">
                    <PanelAnalisa a={analisaPer.get(b.id)!} judul={it.uraian} kode={a?.kode} ubahKe={a ? `/pustaka/${a.pustaka_id}` : undefined} />
                  </td></tr>
                )}
                {ubah === b.id && (
                  <tr><td colSpan={kolom} className="p-2">
                    <PanelUbah item={it} lumpsum={lumpsum} ahsp={p.ahsp} sumber={p.sumber} kelompokAda={[...new Set(data.item.map((x) => kelompokItem(x)))]}
                      onBatal={() => setUbah(null)}
                      onSimpan={async (ubahan) => { const ok = await p.simpanSebaris(it, 'Perubahan', ubahan); if (ok) setUbah(null) }} />
                  </td></tr>
                )}
              </Fragment>
            )
          })}
          {p.barisAkhir?.(kolom)}
        </tbody>
        <tfoot>
          <tr style={{ background: 'var(--bg-table-group)' }}>
            <td /><td /><th scope="row" className="p-2 text-left">Total RAB</th><td /><td /><td />
            <td className="p-2 num font-semibold">{rp(hasil.total)}</td><td className="p-2 num font-semibold">100%</td>{bolehUbah && <td />}
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

/** Isian nama judul/sub judul baru (Enter = simpan, Esc = batal). Tersimpan bersama item pertamanya. */
function IsianJudul({ label, maks, onSimpan, onBatal }: { label: string; maks: number; onSimpan: (n: string) => void; onBatal: () => void }) {
  const [v, setV] = useState('')
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input className="input" style={{ maxWidth: '28rem' }} aria-label={label} placeholder="Misal: Pekerjaan beton" autoFocus value={v} maxLength={Math.max(1, Math.min(60, maks))}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onSimpan(v) } if (e.key === 'Escape') { e.preventDefault(); onBatal() } }} />
      <button type="button" className="btn btn-sm" disabled={!v.trim()} onClick={() => onSimpan(v)}>Buat</button>
      <button type="button" className="btn btn-sm btn-ghost" onClick={onBatal}>Batal</button>
      <span className="form-ket">Judul tersimpan bersama item pertamanya.</span>
    </div>
  )
}

/** Ubah uraian, kelompok, atau analisa satu baris (naik/turun & hapus ada di kolom Aksi). */
function PanelUbah(p: {
  item: RabItem; lumpsum: boolean; ahsp: AhspLengkap[]; sumber: (a: AhspLengkap) => 'resmi' | 'custom'; kelompokAda: string[]
  onSimpan: (u: Partial<RabItem>) => Promise<void>; onBatal: () => void
}) {
  const [uraian, setUraian] = useState(p.item.uraian)
  const [kelompok, setKelompok] = useState(kelompokItem(p.item))
  const [ganti, setGanti] = useState(false)
  const [proses, setProses] = useState(false)
  const pilihan = [...new Set([...JENIS_PEKERJAAN.map(([n]) => n), ...p.kelompokAda])]
  const kirim = async (u: Partial<RabItem>) => { setProses(true); try { await p.onSimpan(u) } finally { setProses(false) } }
  return (
    <div className="grup-form space-y-2">
      <p className="form-ket">Digunakan untuk: mengganti nama pekerjaan, kelompoknya, atau analisa harganya.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="sm:col-span-2"><label className="label" htmlFor={`ub-ur-${p.item.id}`}>Uraian pekerjaan</label>
          <input id={`ub-ur-${p.item.id}`} className="input" value={uraian} onChange={(e) => setUraian(e.target.value)} /></div>
        <div><label className="label" htmlFor={`ub-kl-${p.item.id}`}>Kelompok</label>
          <input id={`ub-kl-${p.item.id}`} className="input" list={`ub-kl-list-${p.item.id}`} value={kelompok} onChange={(e) => setKelompok(e.target.value)} />
          <datalist id={`ub-kl-list-${p.item.id}`}>{pilihan.map((n) => <option key={n} value={n} />)}</datalist></div>
      </div>
      {!p.lumpsum && (ganti ? (
        <PilihAhsp ahsp={p.ahsp} sumber={p.sumber} onBatal={() => setGanti(false)}
          onPilih={(a) => void kirim({ ahsp_id: a.id, uraian: a.uraian, satuan: a.satuan, harga_manual: null })} />
      ) : <button type="button" className="btn btn-sm" aria-label={`Ganti analisa ${p.item.uraian}`} onClick={() => setGanti(true)}>Ganti analisa</button>)}
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={p.onBatal}>Batal</button>
        <button type="button" className="btn btn-primary" disabled={proses || !uraian.trim()}
          onClick={() => void kirim({ uraian: uraian.trim(), kelompok: kelompok.trim().slice(0, 80) })}>{proses ? 'Menyimpan…' : 'Simpan perubahan'}</button>
      </div>
    </div>
  )
}

/** Analisa lengkap satu pekerjaan (hanya baca, format A–F); ubah analisanya di Pustaka. */
export function PanelAnalisa({ a, judul, kode, ubahKe }: { a: ReturnType<typeof analisaTerpakai>[number]; judul: string; kode?: string; ubahKe?: string }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold mr-auto">{kode ? `[${kode}] - ` : ''}{a.uraian} ({a.satuan})</p>
        {ubahKe && <Link to={ubahKe} className="btn btn-sm btn-ghost">Ubah di Pustaka AHSP</Link>}
      </div>
      <TabelAnalisa a={a} judul={judul} />
    </div>
  )
}
