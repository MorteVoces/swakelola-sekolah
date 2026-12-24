// Smart Gallery ala RumpakaSupervisor: panel samping berisi grup (minggu proyek, grup sendiri) dan tujuan kirim; foto
// bisa dipilih banyak atau diseret ke laporan harian, laporan mingguan, grup, atau backup volume.
import { useState, type DragEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { Foto, StatusCcoDok } from '../../lib/db-types'
import { formatTanggal } from '../../lib/format'
import { Dialog } from '../../layout/Dialog'
import { aturTanggalLaporan, buatGrup, keluarGrup, masukGrup, pakaiCco, pakaiItem, pakaiTanggal, type FotoGrup, type FotoGrupIsi } from './api-galeri'
import { grupMinggu, namaCco, pemakaianFoto, tanggalFoto } from './galeri-grup-core'
import { rentangMinggu } from './progres-core'
import { hariIniIso } from './ringkas'

type Tujuan = { jenis: 'harian'; tanggal?: string } | { jenis: 'mingguan'; minggu?: number } | { jenis: 'grup' } | { jenis: 'backup' } | { jenis: 'cco' }
type CcoTujuan = { id: string; nomor: string; tanggal: string; status: StatusCcoDok }
const geser = (t: string, n: number) => { const [y, m, d] = t.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10) }

export function GaleriPintar(p: {
  proyekId: string
  foto: Foto[]
  url: Map<string, string> | undefined
  mulai: string | null
  nMinggu: number
  menu: { id: string; nama: string; urutan: number }[]
  item: { id: string; menu_id: string; uraian: string }[]
  grup: { grup: FotoGrup[]; isi: FotoGrupIsi[] }
  /** CCO proyek; yang sudah disetujui terkunci dan tidak ditawarkan. */
  cco: CcoTujuan[]
  boleh: boolean
  /** Tanggal yang sudah punya laporan harian; kosong = pemakaian foto belum diketahui (masih dimuat). */
  tanggalLaporan?: ReadonlySet<string>
  tampilan: 'grup' | 'semua'
  label: (f: Foto) => string
  onBuka: (f: Foto) => void
}) {
  const qc = useQueryClient()
  const [pilih, setPilih] = useState<Set<string>>(new Set())
  const [fokus, setFokus] = useState<{ jenis: 'minggu'; n: number } | { jenis: 'grup'; id: string } | { jenis: 'belum' } | null>(null)
  const [seret, setSeret] = useState<string[] | null>(null)
  const [tujuan, setTujuan] = useState<(Tujuan & { ids: string[] }) | null>(null)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const [grupBaru, setGrupBaru] = useState(false)
  const dipakai = (f: Foto) => (p.tanggalLaporan ? pemakaianFoto(f, p.tanggalLaporan) : null)
  const belum = p.foto.filter((f) => dipakai(f)?.length === 0).sort((a, b) => tanggalFoto(b).localeCompare(tanggalFoto(a)) || b.dibuat_pada.localeCompare(a.dibuat_pada))
  // Foto yang belum dipakai punya kelompok sendiri di atas, jadi tidak diulang di minggunya
  const perMinggu = grupMinggu(p.foto.filter((f) => dipakai(f)?.length !== 0), p.mulai)
  const isiGrup = (id: string) => p.foto.filter((f) => p.grup.isi.some((x) => x.grup_id === id && x.foto_id === f.id))
  const namaMinggu = (n: number) => (n === 0 ? (p.mulai ? 'Sebelum mulai' : 'Tanpa minggu') : `Minggu ke-${n}`)
  const segarkan = () => Promise.all([qc.invalidateQueries({ queryKey: ['foto', p.proyekId] }), qc.invalidateQueries({ queryKey: ['foto-grup', p.proyekId] })])

  async function jalankan(aksi: () => Promise<unknown>, teks: string) {
    setPesan(null)
    try { await aksi(); await segarkan(); setPilih(new Set()); setTujuan(null); setPesan({ ok: true, teks }) }
    catch (e) { setPesan({ ok: false, teks: e instanceof Error ? e.message : 'Gagal menyimpan' }) }
  }
  const alih = (ids: string[], nyala: boolean) => setPilih((s) => { const x = new Set(s); for (const id of ids) { if (nyala) x.add(id); else x.delete(id) } return x })
  const terpilih = p.foto.filter((f) => pilih.has(f.id)).map((f) => f.id)

  // Seret: foto yang diseret ikut semua yang sudah dicentang (bila ia salah satunya).
  const mulaiSeret = (e: DragEvent, id: string) => { setSeret(pilih.has(id) ? terpilih : [id]); try { e.dataTransfer.setData('text/plain', id) } catch { /* abaikan */ } }
  const target = (aksi: (ids: string[]) => void) => p.boleh ? {
    onDragOver: (e: DragEvent) => { if (seret) e.preventDefault() },
    onDrop: (e: DragEvent) => { if (!seret) return; e.preventDefault(); const ids = seret; setSeret(null); aksi(ids) },
  } : {}

  const ubin = (f: Foto) => {
    const teks = p.label(f)
    const src = p.url?.get(f.path_thumb)
    const dipilih = pilih.has(f.id)
    const pakai = dipakai(f)
    return (
      <li key={f.id} className="relative" draggable={p.boleh ? true : undefined} onDragStart={(e) => mulaiSeret(e, f.id)} onDragEnd={() => setSeret(null)}
        style={dipilih ? { outline: '2px solid var(--accent-primary)', borderRadius: 6 } : undefined}>
        <button type="button" className="block w-full text-left" aria-label={`Buka foto ${teks}`} onClick={() => p.onBuka(f)}>
          {src ? <img src={src} alt={teks} loading="lazy" className="aspect-square w-full rounded object-cover" />
            : <div className="aspect-square w-full animate-pulse rounded" style={{ background: 'var(--bg-hover)' }} />}
          <span className="mt-1 block truncate text-xs" style={{ color: 'var(--text-secondary)' }}>{teks || 'Tanpa keterangan'}</span>
          <span className="block text-xs num text-left" style={{ color: 'var(--text-secondary)' }}>{formatTanggal(tanggalFoto(f))}{f.tanggal_laporan && ' (dipindah)'}</span>
          {pakai && <span className={`badge ${pakai.length ? 'ok' : ''}`} title={pakai.join(', ') || undefined}>{pakai.length ? pakai[0] : 'Belum dipakai'}{pakai.length > 1 && ` +${pakai.length - 1}`}</span>}
        </button>
        {p.boleh && (
          <input type="checkbox" className="absolute left-1 top-1 h-6 w-6" aria-label={`Pilih foto ${teks}`} checked={dipilih} onChange={(e) => alih([f.id], e.target.checked)} />
        )}
      </li>
    )
  }
  const kelompok = (judul: string, sub: string | null, xs: Foto[], kunci: string) => (
    <section key={kunci} className="card space-y-2" aria-label={judul}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold mr-auto">{judul} <span className="badge num">{xs.length} foto</span>{sub && <span className="ml-2 text-xs font-normal" style={{ color: 'var(--text-secondary)' }}>{sub}</span>}</h2>
        {p.boleh && xs.length > 0 && (
          <button type="button" className="btn btn-sm btn-ghost" aria-label={`Pilih semua foto ${judul}`} onClick={() => alih(xs.map((f) => f.id), !xs.every((f) => pilih.has(f.id)))}>
            {xs.every((f) => pilih.has(f.id)) ? 'Lepas semua' : 'Pilih semua'}
          </button>
        )}
      </div>
      {xs.length ? <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">{xs.map(ubin)}</ul>
        : <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{kunci === 'belum' ? 'Semua foto sudah dipakai di laporan.' : 'Belum ada foto. Seret foto ke grup ini di panel samping.'}</p>}
    </section>
  )

  const grupTampil = p.grup.grup.filter((g) => !fokus || (fokus.jenis === 'grup' && fokus.id === g.id))
  const mingguTampil = perMinggu.filter((m) => !fokus || (fokus.jenis === 'minggu' && fokus.n === m.minggu))
  const tombolNav = (teks: string, aktif: boolean, onClick: () => void, extra: object = {}) => (
    <button key={teks.replace(/ \(\d+\)$/, '')} type="button" className={`btn btn-sm justify-start ${aktif ? '' : 'btn-ghost'}`} aria-pressed={aktif} onClick={onClick} {...extra}>{teks}</button>
  )
  const grupAktif = fokus?.jenis === 'grup' ? p.grup.grup.find((g) => g.id === fokus.id) : undefined

  return (
    <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] items-start">
      <nav className="card nav-galeri lg:sticky lg:top-4" aria-label="Grup foto">
        {tombolNav(`Semua foto (${p.foto.length})`, !fokus, () => setFokus(null))}
        {p.tanggalLaporan && tombolNav(`Belum dipakai (${belum.length})`, fokus?.jenis === 'belum', () => setFokus({ jenis: 'belum' }))}
        {perMinggu.map((m) => tombolNav(`${namaMinggu(m.minggu)} (${m.foto.length})`, fokus?.jenis === 'minggu' && fokus.n === m.minggu,
          () => setFokus({ jenis: 'minggu', n: m.minggu }),
          target((ids) => setTujuan(m.minggu > 0 ? { jenis: 'mingguan', minggu: m.minggu, ids } : { jenis: 'harian', ids }))))}
        {p.grup.grup.length > 0 && <p className="label pt-2">Grup sendiri</p>}
        {p.grup.grup.map((g) => tombolNav(`${g.nama} (${isiGrup(g.id).length})`, fokus?.jenis === 'grup' && fokus.id === g.id, () => setFokus({ jenis: 'grup', id: g.id }),
          target((ids) => void jalankan(() => masukGrup(p.proyekId, g.id, ids), `${ids.length} foto masuk grup ${g.nama}.`))))}
        {p.boleh && tombolNav('+ Grup baru', false, () => setGrupBaru(true))}
        {p.boleh && (
          <div className="hidden space-y-1 lg:block">
            <p className="label pt-2">Kirim foto ke sini</p>
            <p className="form-ket">Seret foto ke sini, atau centang lalu pilih tujuan.</p>
            {tombolNav('Harian…', false, () => setTujuan({ jenis: 'harian', ids: terpilih }), { disabled: !terpilih.length && !seret, ...target((ids) => setTujuan({ jenis: 'harian', ids })) })}
            {tombolNav('Mingguan…', false, () => setTujuan({ jenis: 'mingguan', ids: terpilih }), { disabled: !terpilih.length && !seret, ...target((ids) => setTujuan({ jenis: 'mingguan', ids })) })}
            {tombolNav('Grup…', false, () => setTujuan({ jenis: 'grup', ids: terpilih }), { disabled: !terpilih.length && !seret, ...target((ids) => setTujuan({ jenis: 'grup', ids })) })}
            {tombolNav('Backup volume…', false, () => setTujuan({ jenis: 'backup', ids: terpilih }), { disabled: !terpilih.length && !seret, ...target((ids) => setTujuan({ jenis: 'backup', ids })) })}
            {tombolNav('CCO…', false, () => setTujuan({ jenis: 'cco', ids: terpilih }), { disabled: !terpilih.length && !seret, ...target((ids) => setTujuan({ jenis: 'cco', ids })) })}
          </div>
        )}
      </nav>

      <div className="space-y-3">
        {pesan && <p className={pesan.ok ? 'badge ok' : 'field-error'} role={pesan.ok ? 'status' : 'alert'}>{pesan.teks}</p>}
        {p.boleh && terpilih.length > 0 && (
          <section className="card flex flex-wrap items-center gap-2" aria-label="Foto terpilih" style={{ position: 'sticky', top: 0, zIndex: 5 }}>
            <span className="font-semibold mr-auto"><span className="num">{terpilih.length}</span> foto dipilih</span>
            <button type="button" className="btn btn-sm" onClick={() => setTujuan({ jenis: 'harian', ids: terpilih })}>Ke laporan harian</button>
            <button type="button" className="btn btn-sm" onClick={() => setTujuan({ jenis: 'mingguan', ids: terpilih })}>Ke laporan mingguan</button>
            <button type="button" className="btn btn-sm" onClick={() => setTujuan({ jenis: 'grup', ids: terpilih })}>Ke grup</button>
            <button type="button" className="btn btn-sm" onClick={() => setTujuan({ jenis: 'backup', ids: terpilih })}>Ke backup volume</button>
            <button type="button" className="btn btn-sm" onClick={() => setTujuan({ jenis: 'cco', ids: terpilih })}>Ke CCO</button>
            {grupAktif && <button type="button" className="btn btn-sm btn-ghost" onClick={() => void jalankan(() => keluarGrup(grupAktif.id, terpilih), `${terpilih.length} foto dikeluarkan dari ${grupAktif.nama}.`)}>Keluarkan dari {grupAktif.nama}</button>}
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPilih(new Set())}>Batal pilih</button>
          </section>
        )}
        {p.tampilan === 'semua'
          ? kelompok('Semua foto', null, [...p.foto].sort((a, b) => tanggalFoto(b).localeCompare(tanggalFoto(a)) || b.dibuat_pada.localeCompare(a.dibuat_pada)), 'semua')
          : (
            <>
              {(fokus ? fokus.jenis === 'belum' : belum.length > 0) && kelompok('Belum dipakai', 'belum masuk laporan mana pun', belum, 'belum')}
              {grupTampil.map((g) => kelompok(g.nama, 'grup sendiri', isiGrup(g.id), `g-${g.id}`))}
              {mingguTampil.map((m) => {
                const r = m.minggu > 0 && p.mulai ? rentangMinggu(p.mulai, m.minggu) : null
                return kelompok(namaMinggu(m.minggu), r ? `${formatTanggal(r.mulai)} – ${formatTanggal(r.selesai)}` : null, m.foto, `m-${m.minggu}`)
              })}
              {!p.foto.length && <p className="list-row text-sm">Belum ada foto untuk proyek ini.</p>}
            </>
          )}
      </div>

      {grupBaru && <DialogGrupBaru onTutup={() => setGrupBaru(false)} onSimpan={(nama) => { setGrupBaru(false); void jalankan(() => buatGrup(p.proyekId, nama), `Grup ${nama} dibuat.`) }} />}
      {tujuan && <DialogTujuan {...p} tujuan={tujuan} onTutup={() => setTujuan(null)} jalankan={jalankan} />}
    </div>
  )
}

function DialogGrupBaru({ onTutup, onSimpan }: { onTutup: () => void; onSimpan: (nama: string) => void }) {
  const [nama, setNama] = useState('')
  const [galat, setGalat] = useState(false)
  return (
    <Dialog judul="Grup baru" lebar="max-w-md" onTutup={onTutup}>
      <form className="space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); if (nama.trim()) onSimpan(nama.trim()); else setGalat(true) }}>
        <div><label className="label" htmlFor="gb-nama">Nama grup</label>
          <input id="gb-nama" className="input" maxLength={60} placeholder="Mis. Rangka atap" value={nama} aria-invalid={galat || undefined} onChange={(e) => { setNama(e.target.value); setGalat(false) }} />
          {galat && <p className="field-error">Nama grup wajib diisi</p>}</div>
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onTutup}>Batal</button><button type="submit" className="btn btn-primary">Buat grup</button></div>
      </form>
    </Dialog>
  )
}

function DialogTujuan(p: {
  proyekId: string; mulai: string | null; nMinggu: number
  menu: { id: string; nama: string; urutan: number }[]; item: { id: string; menu_id: string; uraian: string }[]
  grup: { grup: FotoGrup[] }
  cco: CcoTujuan[]
  tujuan: Tujuan & { ids: string[] }
  onTutup: () => void
  jalankan: (aksi: () => Promise<unknown>, teks: string) => Promise<void>
}) {
  const { tujuan: t, ids } = { tujuan: p.tujuan, ids: p.tujuan.ids }
  const n = ids.length
  const [tanggal, setTanggal] = useState(t.jenis === 'harian' && t.tanggal ? t.tanggal : hariIniIso())
  const [minggu, setMinggu] = useState(t.jenis === 'mingguan' && t.minggu ? t.minggu : 1)
  const awalMinggu = p.mulai ? rentangMinggu(p.mulai, minggu).mulai : null
  const [hari, setHari] = useState<string | null>(null)
  const hariPakai = hari ?? awalMinggu
  const [grupId, setGrupId] = useState(p.grup.grup[0]?.id ?? '')
  const [namaBaru, setNamaBaru] = useState('')
  const [itemId, setItemId] = useState('')
  const ccoBuka = p.cco.filter((c) => c.status !== 'disetujui')
  const [ccoId, setCcoId] = useState(ccoBuka.length === 1 ? ccoBuka[0].id : '')
  const [pindah, setPindah] = useState(false)
  const taruh = (tgl: string) => (pindah ? aturTanggalLaporan(ids, tgl) : pakaiTanggal(p.proyekId, ids, tgl))
  const pilihPindah = (
    <label className="flex items-center gap-2 min-h-[40px] text-sm sm:col-span-2"><input type="checkbox" checked={pindah} onChange={(e) => setPindah(e.target.checked)} /> Pindahkan saja, lepas dari tanggal lamanya</label>
  )
  const [galat, setGalat] = useState<string | null>(null)
  let isi: ReactNode = null
  let judul = ''
  let kirim: () => void = () => undefined
  if (t.jenis === 'harian') {
    judul = `Kirim ${n} foto ke laporan harian`
    isi = (
      <>
        <div><label className="label" htmlFor="gp-tgl">Tanggal laporan</label>
          <input id="gp-tgl" type="date" className="input" value={tanggal} onChange={(e) => setTanggal(e.target.value)} /></div>
        <p className="form-ket">Foto tampil juga di laporan harian tanggal itu (dan laporan mingguan minggunya). Laporan lain yang sudah memakainya tidak berubah.</p>
        {pilihPindah}
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => void p.jalankan(() => aturTanggalLaporan(ids, null), `${n} foto kembali ke tanggal diambil.`)}>Kembalikan ke tanggal diambil</button>
      </>
    )
    kirim = () => (/^\d{4}-\d{2}-\d{2}$/.test(tanggal) ? void p.jalankan(() => taruh(tanggal), `${n} foto masuk laporan harian ${formatTanggal(tanggal)}.`) : setGalat('Pilih tanggal laporan'))
  } else if (t.jenis === 'mingguan') {
    judul = `Kirim ${n} foto ke laporan mingguan`
    isi = !p.mulai ? <p className="text-sm">Isi tanggal mulai proyek dulu supaya minggu proyek bisa dihitung.</p> : (
      <div className="grid gap-2 sm:grid-cols-2">
        <div><label className="label" htmlFor="gp-minggu">Minggu ke</label>
          <select id="gp-minggu" className="input" value={minggu} onChange={(e) => { setMinggu(Number(e.target.value)); setHari(null) }}>
            {Array.from({ length: Math.max(1, p.nMinggu) }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{m}</option>)}
          </select></div>
        <div><label className="label" htmlFor="gp-hari">Hari</label>
          <select id="gp-hari" className="input" value={hariPakai ?? ''} onChange={(e) => setHari(e.target.value)}>
            {awalMinggu && Array.from({ length: 7 }, (_, i) => geser(awalMinggu, i)).map((d) => <option key={d} value={d}>{formatTanggal(d)}</option>)}
          </select></div>
        <p className="form-ket sm:col-span-2">Laporan mingguan memakai foto laporan harian minggu itu; foto ditempel di hari yang dipilih.</p>
        {pilihPindah}
      </div>
    )
    kirim = () => (hariPakai ? void p.jalankan(() => taruh(hariPakai), `${n} foto masuk laporan mingguan minggu ke-${minggu} (${formatTanggal(hariPakai)}).`) : undefined)
  } else if (t.jenis === 'grup') {
    judul = `Masukkan ${n} foto ke grup`
    isi = (
      <>
        <div><label className="label" htmlFor="gp-grup">Grup</label>
          <select id="gp-grup" className="input" value={grupId} onChange={(e) => setGrupId(e.target.value)}>
            {p.grup.grup.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
            <option value="">Grup baru…</option>
          </select></div>
        {!grupId && <div><label className="label" htmlFor="gp-baru">Nama grup baru</label>
          <input id="gp-baru" className="input" maxLength={60} value={namaBaru} onChange={(e) => setNamaBaru(e.target.value)} /></div>}
      </>
    )
    kirim = () => {
      if (!grupId && !namaBaru.trim()) return setGalat('Tulis nama grup baru')
      const nama = grupId ? p.grup.grup.find((g) => g.id === grupId)?.nama : namaBaru.trim()
      void p.jalankan(async () => { const id = grupId || await buatGrup(p.proyekId, namaBaru); await masukGrup(p.proyekId, id, ids) }, `${n} foto masuk grup ${nama}.`)
    }
  } else if (t.jenis === 'cco') {
    judul = `Kirim ${n} foto ke CCO`
    isi = ccoBuka.length ? (
      <>
        <div><label className="label" htmlFor="gp-cco">CCO</label>
          <select id="gp-cco" className="input" value={ccoId} onChange={(e) => setCcoId(e.target.value)}>
            <option value="">Pilih CCO</option>
            {ccoBuka.map((c) => <option key={c.id} value={c.id}>{namaCco(c)}{c.status === 'draf' ? ' (draf)' : ''}</option>)}
          </select></div>
        <p className="form-ket">Foto menjadi lampiran CCO dan ikut tercetak di berita acaranya. CCO yang sudah disetujui terkunci.</p>
      </>
    ) : <p className="text-sm">Belum ada CCO yang bisa ditambah foto. <Link to={`/proyek/${p.proyekId}/cco`} className="underline">Buat CCO atau simpan drafnya dulu</Link>.</p>
    kirim = () => {
      const c = ccoBuka.find((x) => x.id === ccoId)
      if (!c) return setGalat('Pilih CCO')
      void p.jalankan(() => pakaiCco(p.proyekId, ids, c.id), `${n} foto masuk ${namaCco(c)}.`)
    }
  } else {
    judul = `Kirim ${n} foto ke backup volume`
    const menuUrut = [...p.menu].sort((a, b) => a.urutan - b.urutan)
    isi = (
      <>
        <div><label className="label" htmlFor="gp-item">Item pekerjaan</label>
          <select id="gp-item" className="input" value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">Pilih item</option>
            {menuUrut.map((m) => (
              <optgroup key={m.id} label={m.nama}>{p.item.filter((i) => i.menu_id === m.id).map((i) => <option key={i.id} value={i.id}>{i.uraian}</option>)}</optgroup>
            ))}
          </select></div>
        <p className="form-ket">Foto menjadi bukti backup volume (realisasi) item itu. Foto yang sudah menjadi bukti item lain tetap ada di sana juga.</p>
      </>
    )
    kirim = () => {
      const it = p.item.find((i) => i.id === itemId)
      if (!it) return setGalat('Pilih item pekerjaan')
      void p.jalankan(() => pakaiItem(p.proyekId, ids, it.id, it.menu_id), `${n} foto masuk backup volume ${it.uraian}.`)
    }
  }
  return (
    <Dialog judul={judul} lebar="max-w-lg" onTutup={p.onTutup}>
      <div className="space-y-2">{isi}</div>
      {galat && <p className="field-error" role="alert">{galat}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn" onClick={p.onTutup}>Batal</button>
        <button type="button" className="btn btn-primary" disabled={t.jenis === 'cco' && !ccoBuka.length} onClick={kirim}>{t.jenis === 'grup' ? 'Masukkan' : 'Kirim'}</button>
      </div>
    </Dialog>
  )
}
