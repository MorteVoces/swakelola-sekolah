// Jendela "Analisa baru": membuat analisa harga satuan di AHSP custom kantor tanpa meninggalkan RAB.
import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import type { JenisSumberDaya, SumberDaya } from '../../lib/db-types'
import { formatRupiah, parseRupiah } from '../../lib/format'
import { Dialog } from '../../layout/Dialog'
import { hitungAnalisa, kodeBerikut, kodeCustomBerikut } from './analisa-baru-core'
import { daftarAhsp, daftarSumberDaya, imporSumberDaya, simpanAhspCustom, useHargaDasar, usePustaka, useSumberDaya, type AhspLengkap, type KomponenSimpan } from './api-pustaka'
import { keTeksDb, parseDesKetik } from './desimal'

const BAGIAN: { jenis: JenisSumberDaya; huruf: 'A' | 'B' | 'C'; judul: string; cari: string; baru: string }[] = [
  { jenis: 'upah', huruf: 'A', judul: 'Tenaga kerja', cari: 'Cari tenaga kerja', baru: 'Tenaga baru' },
  { jenis: 'bahan', huruf: 'B', judul: 'Bahan', cari: 'Cari bahan', baru: 'Bahan baru' },
  { jenis: 'alat', huruf: 'C', judul: 'Peralatan', cari: 'Cari peralatan', baru: 'Alat baru' },
]
const IKON = { 'aria-hidden': true, strokeWidth: 1.75, size: 15 } as const
const rp = (n: bigint | null) => (n === null ? '—' : formatRupiah(Number(n)))

interface Baris {
  kunci: number
  jenis: JenisSumberDaya
  /** Sumber daya yang sudah ada; null = sumber daya baru yang diisi di sini. */
  sd: SumberDaya | null
  nama: string
  satuan: string
  hargaTeks: string
  koefisien: string
}

export function JendelaAnalisa(p: {
  uraianAwal: string
  daerah: string
  tahun: number
  /** Pustaka acuan RAB; sumber daya yang ditawarkan hanya dari pustaka ini dan pustaka Custom. */
  pustakaAcuan: string | null
  /** Kode analisa yang sudah ada di pustaka Custom (untuk usulan kode dan cegah tabrakan). */
  kodeCustom: string[]
  onSimpan: (a: AhspLengkap) => void
  onTutup: () => void
}) {
  const qc = useQueryClient()
  const custom = (usePustaka().data ?? []).find((x) => x.jenis === 'custom')
  const semuaSd = useSumberDaya().data ?? []
  const hargaDasar = useHargaDasar(p.daerah, p.tahun).data
  const harga = useMemo(() => new Map((hargaDasar ?? []).map((h) => [h.sumber_daya_id, BigInt(h.harga)])), [hargaDasar])
  const sdBoleh = semuaSd.filter((s) => s.pustaka_id === p.pustakaAcuan || s.pustaka_id === custom?.id || !p.pustakaAcuan)
  const [kodeUsulan] = useState(() => kodeCustomBerikut(p.kodeCustom))
  const [kode, setKode] = useState(kodeUsulan)
  const [uraian, setUraian] = useState(p.uraianAwal)
  const [satuan, setSatuan] = useState('')
  const [baris, setBaris] = useState<Baris[]>([])
  const [cari, setCari] = useState<Record<JenisSumberDaya, string>>({ upah: '', bahan: '', alat: '' })
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [nomor, setNomor] = useState(1)

  const hargaBaris = (b: Baris): bigint | null => (b.sd ? harga.get(b.sd.id) ?? null : (() => { const n = parseRupiah(b.hargaTeks); return n === null ? null : BigInt(n) })())
  const hasil = hitungAnalisa(baris.map((b) => ({ jenis: b.jenis, koefisien: b.koefisien, harga: hargaBaris(b) })))
  const kodeDipakai = p.kodeCustom.some((k) => k.toLowerCase() === kode.trim().toLowerCase())
  const kurang = (b: Baris) => {
    const k = parseDesKetik(b.koefisien)
    if (k === null || k <= 0n) return 'Koefisien harus angka lebih dari 0'
    if (!b.sd && (!b.nama.trim() || !b.satuan.trim())) return 'Nama dan satuan wajib diisi'
    if (!b.sd && parseRupiah(b.hargaTeks) === null) return 'Harga dasar tidak terbaca'
    return null
  }
  const siap = !!custom && !!kode.trim() && !kodeDipakai && !!uraian.trim() && !!satuan.trim() && baris.length > 0 && baris.every((b) => !kurang(b))
  const terisi = baris.length > 0 || !!satuan.trim() || uraian !== p.uraianAwal

  const tambahBaris = (jenis: JenisSumberDaya, sd: SumberDaya | null) => {
    setBaris((x) => [...x, { kunci: nomor, jenis, sd, nama: sd?.nama ?? '', satuan: sd?.satuan ?? '', hargaTeks: '', koefisien: '' }])
    setNomor((n) => n + 1)
    if (sd) setCari((c) => ({ ...c, [jenis]: '' }))
  }
  const ubahBaris = (kunci: number, u: Partial<Baris>) => setBaris((x) => x.map((b) => (b.kunci === kunci ? { ...b, ...u } : b)))
  const tutup = () => { if (!terisi || window.confirm('Buang analisa yang sedang diisi?')) p.onTutup() }

  async function simpan() {
    if (!siap || !custom) return
    setProses(true)
    setGalat(null)
    try {
      // Daftar di HP bisa basi: cek kode ke server tepat sebelum menyimpan supaya tidak menimpa analisa/bahan orang lain
      // (impor_ahsp & impor_sumber_daya memperbarui baris berkode sama).
      const [ahspSegar, sdSegar] = await Promise.all([
        qc.fetchQuery({ queryKey: ['ahsp'], queryFn: daftarAhsp, staleTime: 0 }),
        qc.fetchQuery({ queryKey: ['sumber_daya'], queryFn: daftarSumberDaya, staleTime: 0 }),
      ])
      const kodeCustomSegar = ahspSegar.filter((a) => a.pustaka_id === custom.id).map((a) => a.kode)
      let k = kode.trim()
      if (kodeCustomSegar.some((x) => x.toLowerCase() === k.toLowerCase())) {
        if (k !== kodeUsulan) throw new Error(`Kode ${k} sudah dipakai di AHSP custom. Ganti kodenya.`)
        k = kodeCustomBerikut(kodeCustomSegar)
        setKode(k)
      }
      const kodeSdAda = sdSegar.filter((s) => s.pustaka_id === custom.id).map((s) => s.kode)
      const baru: { kode: string; nama: string; jenis: JenisSumberDaya; satuan: string; harga: bigint }[] = []
      const komponen: KomponenSimpan[] = []
      for (const b of baris) {
        const koef = keTeksDb(parseDesKetik(b.koefisien)!)
        if (b.sd) { komponen.push({ sumber_daya_id: b.sd.id, koefisien: koef }); continue }
        const k = kodeBerikut('SDK', [...kodeSdAda, ...baru.map((x) => x.kode)])
        baru.push({ kode: k, nama: b.nama.trim(), jenis: b.jenis, satuan: b.satuan.trim(), harga: BigInt(parseRupiah(b.hargaTeks)!) })
        komponen.push({ kode_sumber_daya: k, koefisien: koef })
      }
      if (baru.length) await imporSumberDaya(baru, p.daerah, p.tahun, custom.id)
      await simpanAhspCustom({ kode: k, uraian: uraian.trim(), satuan: satuan.trim(), komponen }, custom.id)
      await Promise.all([qc.invalidateQueries({ queryKey: ['sumber_daya'] }), qc.invalidateQueries({ queryKey: ['harga_dasar'] })])
      const semua = await qc.fetchQuery({ queryKey: ['ahsp'], queryFn: daftarAhsp, staleTime: 0 })
      const a = semua.find((x) => x.pustaka_id === custom.id && x.kode === k)
      if (!a) throw new Error('Analisa tersimpan tetapi belum termuat. Muat ulang halaman lalu pilih dari AHSP custom.')
      p.onSimpan(a)
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal menyimpan analisa')
    } finally {
      setProses(false)
    }
  }

  return (
    <Dialog judul="Analisa baru" onTutup={tutup} lebar="max-w-4xl">
      <p className="form-ket">Digunakan untuk: membuat analisa harga satuan baru di AHSP custom kantor, lalu langsung dipakai untuk item RAB ini.</p>
      {!custom && <p className="field-error" role="alert">Pustaka AHSP custom kantor belum tersedia. Hubungi Team Leader.</p>}
      <div className="grup-form grid gap-2 sm:grid-cols-4">
        <div><label className="label" htmlFor="an-kode">Kode</label>
          <input id="an-kode" className="input" value={kode} onChange={(e) => setKode(e.target.value)} aria-invalid={kodeDipakai} />
          {kodeDipakai && <p className="field-error">Kode sudah dipakai di AHSP custom</p>}</div>
        <div className="sm:col-span-2"><label className="label" htmlFor="an-uraian">Uraian analisa</label>
          <input id="an-uraian" className="input" value={uraian} onChange={(e) => setUraian(e.target.value)} /></div>
        <div><label className="label" htmlFor="an-satuan">Satuan analisa</label>
          <input id="an-satuan" className="input" value={satuan} onChange={(e) => setSatuan(e.target.value)} placeholder="m2, m1, bh" /></div>
      </div>
      {BAGIAN.map((g) => {
        const isi = baris.filter((b) => b.jenis === g.jenis)
        const q = cari[g.jenis].trim().toLowerCase()
        const cocok = q ? sdBoleh.filter((s) => s.jenis === g.jenis && (s.nama.toLowerCase().includes(q) || s.kode.toLowerCase().includes(q))).slice(0, 8) : []
        const jml = g.huruf === 'A' ? hasil.A : g.huruf === 'B' ? hasil.B : hasil.C
        return (
          <section key={g.jenis} className="grup-form space-y-2" aria-label={`${g.huruf} ${g.judul}`}>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold mr-auto">{g.huruf} · {g.judul}</h3>
              <span className="num text-sm">{rp(jml)}</span>
            </div>
            {isi.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr><th className="p-1 text-left">Uraian</th><th className="p-1 text-left">Sat</th><th className="p-1 text-right">Koefisien</th><th className="p-1 text-right">Harga dasar</th><th className="p-1 text-right">Jumlah</th><th className="p-1" /></tr></thead>
                  <tbody>
                    {isi.map((b) => {
                      const h = hargaBaris(b)
                      const k = parseDesKetik(b.koefisien)
                      const label = b.sd ? b.sd.nama : (b.nama.trim() || g.baru.toLowerCase())
                      const j = h !== null && k !== null && k >= 0n ? hitungAnalisa([{ jenis: b.jenis, koefisien: b.koefisien, harga: h }]).D : null
                      const salah = b.koefisien.trim() ? kurang(b) : null
                      return (
                        <tr key={b.kunci}>
                          <td className="p-1">
                            {b.sd ? <>{b.sd.nama} <span style={{ color: 'var(--text-secondary)' }}>({b.sd.kode})</span></> : (
                              <input className="input" aria-label={`Nama ${g.baru.toLowerCase()}`} value={b.nama} onChange={(e) => ubahBaris(b.kunci, { nama: e.target.value })} placeholder="Nama" />
                            )}
                          </td>
                          <td className="p-1">
                            {b.sd ? b.sd.satuan : <input className="input w-20" aria-label={`Satuan ${g.baru.toLowerCase()}`} value={b.satuan} onChange={(e) => ubahBaris(b.kunci, { satuan: e.target.value })} />}
                          </td>
                          <td className="p-1 text-right">
                            <input className="input num w-24" inputMode="decimal" aria-label={`Koefisien ${label}`} value={b.koefisien}
                              onChange={(e) => ubahBaris(b.kunci, { koefisien: e.target.value })} aria-invalid={!!salah} />
                            {salah && <p className="field-error">{salah}</p>}
                          </td>
                          <td className="p-1 text-right">
                            {b.sd ? (h === null ? <span className="badge warn">Belum ada harga</span> : <span className="num">{rp(h)}</span>) : (
                              <input className="input num w-28" inputMode="numeric" aria-label={`Harga dasar ${g.baru.toLowerCase()}`} value={b.hargaTeks} onChange={(e) => ubahBaris(b.kunci, { hargaTeks: e.target.value })} />
                            )}
                          </td>
                          <td className="p-1 num">{rp(j)}</td>
                          <td className="p-1">
                            <button type="button" className="btn btn-icon btn-sm btn-ghost btn-danger" aria-label={`Hapus ${label}`} onClick={() => setBaris((x) => x.filter((y) => y.kunci !== b.kunci))}><Trash2 {...IKON} /></button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <div className="grow min-w-48">
                <label className="label" htmlFor={`an-cari-${g.jenis}`}>{g.cari}</label>
                <input id={`an-cari-${g.jenis}`} className="input" value={cari[g.jenis]} placeholder="Nama atau kode"
                  onChange={(e) => setCari((c) => ({ ...c, [g.jenis]: e.target.value }))} />
              </div>
              <button type="button" className="btn btn-sm" onClick={() => tambahBaris(g.jenis, null)}><Plus {...IKON} />{g.baru}</button>
            </div>
            {q && (cocok.length ? (
              <div className="flex flex-col gap-1">
                {cocok.map((s) => (
                  <button key={s.id} type="button" className="btn btn-ghost btn-sm justify-start text-left" style={{ height: 'auto', whiteSpace: 'normal' }} onClick={() => tambahBaris(g.jenis, s)}>
                    {s.kode} · {s.nama} <span style={{ color: 'var(--text-secondary)' }}>({s.satuan}{harga.has(s.id) ? `, ${rp(harga.get(s.id)!)}` : ', belum ada harga'})</span>
                  </button>
                ))}
              </div>
            ) : <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Tidak ditemukan. Pakai tombol "{g.baru}" untuk menambahkannya.</p>)}
          </section>
        )
      })}
      <div className="grup-form flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-sm">D = A + B + C · harga satuan</span>
        <span className="num font-semibold" data-testid="analisa-D">{rp(hasil.D)}{satuan.trim() ? ` / ${satuan.trim()}` : ''}</span>
        {!hasil.lengkap && <span className="badge warn">Ada harga dasar yang belum ada</span>}
      </div>
      {galat && <p className="field-error" role="alert">{galat}</p>}
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={tutup}>Batal</button>
        <button type="button" className="btn btn-primary" disabled={!siap || proses} onClick={() => void simpan()}>{proses ? 'Menyimpan…' : 'Simpan & pakai di RAB'}</button>
      </div>
    </Dialog>
  )
}

