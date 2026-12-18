// RAB satu tabel ala RumpakaSupervisor: menu (A) → kelompok (I) → item (1). Angka diubah langsung di sel.
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import type { RabItem } from '../../lib/db-types'
import { formatRupiah } from '../../lib/format'
import { SelAngka } from '../../lib/SelAngka'
import type { HasilRab } from './ahsp-core'
import { analisaTerpakai, LABEL_JENIS_ANALISA } from './analisa-core'
import type { AhspLengkap } from './api-pustaka'
import { hapusItem, hapusMenu, pindahUrutan, type DataRab } from './api-rab'
import { formatDes } from './desimal'
import { JENIS_PEKERJAAN, kelompokItem } from './kelompok-core'
import { PilihAhsp } from './PilihAhsp'
import { desKeAngka, susunTabelRab } from './rab-tabel-core'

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
  /** Form tambah item yang sedang terbuka (ditaruh tepat setelah baris "tambah" kelompoknya). */
  tambahTerbuka: { menuId: string; kelompok: string } | null
  formTambah: ReactNode
  onTambah: (t: { menuId: string; kelompok: string }) => void
}) {
  const { data, hasil, bolehUbah } = p
  const [lihat, setLihat] = useState<string | null>(null)
  const [ubah, setUbah] = useState<string | null>(null)
  const baris = useMemo(() => susunTabelRab(data.menu, data.item, hasil, bolehUbah), [data.menu, data.item, hasil, bolehUbah])
  const itemPer = new Map(data.item.map((i) => [i.id, i]))
  const hasilPer = new Map(hasil.baris.map((h) => [h.id, h]))
  const ahspPer = new Map(p.ahsp.map((a) => [a.id, a]))
  const analisaPer = useMemo(() => {
    const m = new Map<string, ReturnType<typeof analisaTerpakai>[number]>()
    for (const a of analisaTerpakai(data.item, data.komponen)) for (const id of a.itemIds) m.set(id, a)
    return m
  }, [data.item, data.komponen])
  const kolom = bolehUbah ? 8 : 7
  const menuPer = new Map(data.menu.map((m) => [m.id, m]))

  return (
    <div className="card p-0 overflow-x-auto">
      <table className="tabel-rab w-full text-sm" style={{ minWidth: 900 }}>
        <thead>
          <tr style={{ background: 'var(--bg-table-head)' }}>
            <th scope="col" className="p-2 text-left" style={{ width: '5%' }}>No</th>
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
                <tr key={`m-${b.id}`} className="baris-menu" aria-label={b.judul}>
                  <td className="p-2 font-semibold">{b.nomor}</td>
                  <th scope="row" className="p-2 text-left font-semibold">{b.judul}</th>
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
              )
            }
            if (b.jenis === 'kelompok') {
              return (
                <tr key={`k-${b.kunci}`} className="baris-kelompok" aria-label={`${b.nomor} ${b.nama}`}>
                  <td className="p-2 font-semibold">{b.nomor}</td>
                  <th scope="row" className="p-2 text-left font-semibold">{b.nama}</th>
                  <td /><td /><td />
                  <td className="p-2 num font-semibold">{rp(b.jumlah)}</td>
                  <td />{bolehUbah && <td />}
                </tr>
              )
            }
            if (b.jenis === 'tambah') {
              const buka = p.tambahTerbuka?.menuId === b.menuId && p.tambahTerbuka.kelompok === b.kelompok
              const di = b.kelompok || menuPer.get(b.menuId)?.nama || ''
              return (
                <Fragment key={`t-${b.menuId}-${b.kelompok}`}>
                  <tr>
                    <td />
                    <td className="p-2" colSpan={kolom - 1}>
                      {!buka && (
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => p.onTambah({ menuId: b.menuId, kelompok: b.kelompok })}>
                          <Plus {...IKON} /> Tambah item di {di}
                        </button>
                      )}
                    </td>
                  </tr>
                  {buka && <tr><td colSpan={kolom} className="p-2">{p.formTambah}</td></tr>}
                </Fragment>
              )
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
                  <td className="p-2" style={{ overflowWrap: 'anywhere' }}>
                    {it.uraian}
                    {h.kurang.length > 0 && <div><span className="badge warn">Harga belum ada: {h.kurang.join(', ')}</span></div>}
                    <div className="flex flex-wrap items-center gap-1 mt-0.5">
                      {lumpsum ? <span className="badge">Lumpsum</span> : src ? <span className={`badge ${src === 'custom' ? 'warn' : 'ok'}`}>{src === 'custom' ? 'AHSP custom' : 'AHSP resmi'}</span> : null}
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
        </tbody>
        <tfoot>
          <tr style={{ background: 'var(--bg-table-group)' }}>
            <td /><th scope="row" className="p-2 text-left">Total RAB</th><td /><td /><td />
            <td className="p-2 num font-semibold">{rp(hasil.total)}</td><td className="p-2 num font-semibold">100%</td>{bolehUbah && <td />}
          </tr>
        </tfoot>
      </table>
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

/** Analisa lengkap satu pekerjaan (hanya baca): komponen × koefisien × harga; ubah analisanya di Pustaka. */
export function PanelAnalisa({ a, judul, kode, ubahKe }: { a: ReturnType<typeof analisaTerpakai>[number]; judul: string; kode?: string; ubahKe?: string }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold mr-auto">{kode ? `[${kode}] - ` : ''}{a.uraian} ({a.satuan})</p>
        {ubahKe && <Link to={ubahKe} className="btn btn-sm btn-ghost">Ubah di Pustaka AHSP</Link>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm" aria-label={`Analisa ${judul}`}>
          <thead><tr><th className="p-1 text-left">Komponen</th><th className="p-1 text-left">Kode</th><th className="p-1">Sat</th><th className="p-1 text-right">Koef</th><th className="p-1 text-right">Harga</th><th className="p-1 text-right">Jumlah</th></tr></thead>
          <tbody>
            {a.kelompok.flatMap((k) => [
              <tr key={k.jenis}><td colSpan={6} className="p-1 font-semibold">{LABEL_JENIS_ANALISA[k.jenis]}</td></tr>,
              ...k.baris.map((x) => (
                <tr key={x.kode}><td className="p-1">{x.nama}</td><td className="p-1">{x.kode}</td><td className="p-1 text-center">{x.satuan}</td>
                  <td className="p-1 num">{formatDes(x.koefisien, 4)}</td><td className="p-1 num">{rp(x.harga)}</td><td className="p-1 num">{rp(x.jumlah)}</td></tr>
              )),
            ])}
            <tr><td colSpan={5} className="p-1 font-semibold">Harga satuan pekerjaan</td><td className="p-1 num font-semibold">{rp(a.hargaSatuan)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
