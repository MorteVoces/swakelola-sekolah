// Cashflow Team Leader: perkiraan sisa uang per bulan dan daftar rencana yang belum terjadi.
import { useState } from 'react'
import { tanya } from '../../layout/Tanya'
import { useLayarHp } from '../../layout/useLayarHp'
import type { Proyek } from '../../lib/db-types'
import { angkaRupiah, formatRupiah, formatTanggal } from '../../lib/format'
import { hariIniIso } from '../pengawasan/ringkas'
import { hapusRencana } from './api-uang-tl'
import { hitungCashflow, namaBulan, type RencanaUang } from './cashflow-core'
import { DialogRencana } from './DialogRencana'
import type { UangTl } from './uang-tl-core'

const warnaSisa = (n: number) => (n < 0 ? { color: 'var(--danger)' } : undefined)

/** uang & terbuka sudah disaring per proyek bila `proyek` terisi. */
export function TabCashflow({ uang, semuaUang, terbuka, proyek, daftarProyek, nama, onTerjadi, segarkan, coba }: {
  uang: UangTl[]; semuaUang: UangTl[]; terbuka: RencanaUang[]; proyek: string; daftarProyek: Proyek[]; nama: Map<string, string>
  onTerjadi: (r: RencanaUang) => void; segarkan: () => Promise<unknown>; coba: (f: () => Promise<unknown>) => Promise<void>
}) {
  const hp = useLayarHp()
  const [form, setForm] = useState<RencanaUang | 'baru' | null>(null)
  const hariIni = hariIniIso()
  const c = hitungCashflow(uang, terbuka, hariIni)
  const lewat = terbuka.filter((r) => r.tanggal < hariIni).length
  const hapus = async (r: RencanaUang) => { if (await tanya(`Hapus rencana "${r.uraian}" ${formatTanggal(r.tanggal)}?`, { ya: 'Hapus', bahaya: true })) void coba(async () => { await hapusRencana(r.id); await segarkan() }) }
  return (
    <div className="space-y-4">
      <div className={`pita-status${c.kurang || lewat ? ' is-perhatian' : ''}`} role="status">
        <div className="grow min-w-0 text-sm">
          <p className="font-semibold">{c.kurang ? (c.kurang.sejak === hariIni ? 'Uang sekarang sudah kurang' : `Uang diperkirakan kurang mulai ${formatTanggal(c.kurang.sejak)}`) : terbuka.length ? 'Uang diperkirakan cukup' : 'Belum ada rencana uang'}</p>
          <p>{c.kurang ? <>Kekurangan terbesar <strong className="num">{formatRupiah(c.kurang.terbesar)}</strong>. </> : !terbuka.length && 'Tambah uang yang bakal masuk dan keluar untuk melihat perkiraannya. '}Sisa sekarang <strong className="num">{formatRupiah(c.sekarang)}</strong>.{lewat > 0 && ` ${lewat} rencana sudah lewat tanggal.`}</p>
        </div>
        <button type="button" className="btn" onClick={() => setForm('baru')}>Tambah rencana</button>
      </div>

      <section className="card panel" aria-label="Perkiraan per bulan">
        <div className="panel-kepala"><h2 className="font-semibold">Perkiraan per bulan</h2></div>
        {hp ? (
          <ul className="space-y-2 p-3">{c.bulan.map((b) => (
            <li key={b.bulan} className="list-row text-sm space-y-1">
              <div className="flex flex-wrap gap-x-2"><span className="font-semibold mr-auto">{namaBulan(b.bulan)}</span><span>Sisa <strong className="num" style={warnaSisa(b.sisa)}>{formatRupiah(b.sisa)}</strong></span></div>
              <p className="form-ket flex flex-wrap gap-x-3"><span>Masuk <span className="num">{formatRupiah(b.masuk)}</span></span><span>Keluar <span className="num">{formatRupiah(b.keluar)}</span></span></p>
            </li>
          ))}</ul>
        ) : (
          <div className="lembar-gulir"><table className="tabel tabel-rupiah w-full text-sm" aria-label="Perkiraan per bulan">
            <thead><tr><th scope="col" className="kiri">Bulan</th><th scope="col" className="kanan">Masuk (Rp)</th><th scope="col" className="kanan">Keluar (Rp)</th><th scope="col" className="kanan">Sisa akhir bulan (Rp)</th></tr></thead>
            <tbody>{c.bulan.map((b) => <tr key={b.bulan}><td className="kiri">{namaBulan(b.bulan)}</td><td className="kanan">{angkaRupiah(b.masuk)}</td><td className="kanan">{angkaRupiah(b.keluar)}</td><td className="kanan font-semibold" style={warnaSisa(b.sisa)}>{angkaRupiah(b.sisa)}</td></tr>)}</tbody>
          </table></div>
        )}
        <p className="panel-isi form-ket">Gabungan catatan yang sudah terjadi dan rencana. Rencana yang lewat tanggal dihitung bulan ini.{c.sisaRencana > 0 && ` ${c.sisaRencana} rencana setelah ${namaBulan(c.bulan[c.bulan.length - 1].bulan)} tidak ikut di tabel.`}</p>
      </section>

      {terbuka.length > 0 && (
        <section className="card panel" aria-label="Rencana yang belum terjadi">
          <div className="panel-kepala"><h2 className="font-semibold mr-auto">Rencana yang belum terjadi</h2><span className="form-ket">{terbuka.length} rencana</span></div>
          <ul className="space-y-2 p-3">{terbuka.map((r) => {
            const sebut = `${r.uraian} ${formatTanggal(r.tanggal)}`
            return (
              <li key={r.id} className="list-row flex flex-wrap items-center gap-2 text-sm">
                <div className="grow min-w-0" style={{ flexBasis: 240 }}>
                  <p className="flex flex-wrap items-center gap-2"><span className="font-semibold" style={{ overflowWrap: 'anywhere' }}>{r.uraian}</span><span className={`badge ${r.jenis === 'masuk' ? 'ok' : 'warn'}`}>{r.jenis === 'masuk' ? 'Masuk' : 'Keluar'}</span>{r.tanggal < hariIni && <span className="badge bad">Lewat tanggal</span>}</p>
                  <p className="form-ket">{formatTanggal(r.tanggal)}{!proyek && ` · ${nama.get(r.proyek_id) ?? ''}`}{r.pihak && ` · ${r.jenis === 'masuk' ? 'dari' : 'kepada'} ${r.pihak}`}</p>
                </div>
                <strong className="num">{formatRupiah(r.nominal)}</strong>
                <span className="flex flex-wrap gap-1">
                  <button type="button" className="btn btn-sm" aria-label={`Sudah terjadi: ${sebut}`} onClick={() => onTerjadi(r)}>Sudah terjadi</button>
                  <button type="button" className="btn btn-sm btn-ghost" aria-label={`Ubah rencana ${sebut}`} onClick={() => setForm(r)}>Ubah</button>
                  <button type="button" className="btn btn-sm btn-ghost btn-danger" aria-label={`Hapus rencana ${sebut}`} onClick={() => void hapus(r)}>Hapus</button>
                </span>
              </li>
            )
          })}</ul>
        </section>
      )}
      {form && <DialogRencana proyek={daftarProyek.filter((p) => !p.diarsipkan_pada || p.id === proyek || (form !== 'baru' && p.id === form.proyek_id))} uang={semuaUang} lama={form === 'baru' ? null : form} proyekAwal={proyek} onTutup={() => setForm(null)} onSimpan={segarkan} />}
    </div>
  )
}
