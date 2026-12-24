// Menu Keuangan Team Leader: uang masuk, keluar, dan sisa per proyek. Terpisah dari buku resmi sekolah.
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useSesi } from '../../auth/useSesi'
import { GalatMuat } from '../../layout/GalatMuat'
import { tanya } from '../../layout/Tanya'
import { useLayarHp } from '../../layout/useLayarHp'
import { angkaRupiah, formatRupiah, formatTanggal } from '../../lib/format'
import { useDaftarProyek } from '../proyek/api'
import { useAnggotaKantor } from '../tim/api'
import { hapusUang, urlBukti, useUangTl } from './api-uang-tl'
import { DialogUang } from './DialogUang'
import { jumlahUang, LABEL_JENIS_UANG, saringUang, uangPerProyek, type JenisUang, type UangTl } from './uang-tl-core'

const warnaSisa = (n: number) => (n < 0 ? { color: 'var(--danger)' } : undefined)

export function HalamanUangTl() {
  const tl = !!useSesi().pengguna?.team_leader
  const qc = useQueryClient()
  const hp = useLayarHp()
  const [alamat, setAlamat] = useSearchParams()
  const qU = useUangTl(tl)
  const qP = useDaftarProyek()
  const anggota = useAnggotaKantor().data ?? []
  const [form, setForm] = useState<UangTl | 'baru' | null>(null)
  const [jenis, setJenis] = useState<'' | JenisUang>('')
  const [bulan, setBulan] = useState('')
  const [cari, setCari] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  if (!tl) return <p className="text-sm">Halaman ini hanya untuk Team Leader.</p>
  if (qU.isLoading || qP.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat keuangan" />
  if (!qU.data || !qP.data) return <GalatMuat teks="Keuangan tidak bisa dimuat." />

  const proyek = alamat.get('proyek') ?? ''
  const pilihProyek = (id: string) => setAlamat(id ? { proyek: id } : {}, { replace: true })
  const nama = new Map(qP.data.map((p) => [p.id, p.nama_sekolah]))
  const pencatat = new Map(anggota.map((a) => [a.id, a.nama]))
  const per = uangPerProyek(qP.data, qU.data)
  const lingkup = proyek ? qU.data.filter((u) => u.proyek_id === proyek) : qU.data
  const total = jumlahUang(lingkup)
  const daftar = saringUang(qU.data, { proyek, jenis, bulan, cari })
  const tersaring = !!(jenis || bulan || cari.trim())
  const jumlah = jumlahUang(daftar)
  const segarkan = () => qc.invalidateQueries({ queryKey: ['uang-tl'] })
  const coba = async (f: () => Promise<unknown>) => { setGalat(null); try { await f() } catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal') } }
  const hapus = async (u: UangTl) => { if (await tanya(`Hapus ${LABEL_JENIS_UANG[u.jenis].toLowerCase()} "${u.uraian}" sebesar ${formatRupiah(u.nominal)}? Tidak bisa dikembalikan.`, { ya: 'Hapus', bahaya: true })) void coba(async () => { await hapusUang(u); await segarkan() }) }
  const lihat = (u: UangTl) => {
    // Tab dibuka sebelum menunggu alamatnya supaya tidak dihalangi pemblokir pop-up
    const tab = window.open('', '_blank')
    void coba(async () => { try { const a = await urlBukti(u.bukti_path!); if (tab) { tab.opener = null; tab.location.href = a } } catch (e) { tab?.close(); throw e } })
  }
  const aksi = (u: UangTl) => (
    <span className="flex flex-wrap gap-1 justify-end">
      {u.bukti_path && <button type="button" className="btn btn-sm btn-ghost" aria-label={`Lihat bukti ${u.uraian}`} onClick={() => lihat(u)}>Bukti</button>}
      <button type="button" className="btn btn-sm btn-ghost" aria-label={`Ubah ${u.uraian}`} onClick={() => setForm(u)}>Ubah</button>
      <button type="button" className="btn btn-sm btn-ghost btn-danger" aria-label={`Hapus ${u.uraian}`} onClick={() => void hapus(u)}>Hapus</button>
    </span>
  )
  const rincian = (u: UangTl) => [u.pihak && `${u.jenis === 'masuk' ? 'Dari' : 'Kepada'} ${u.pihak}`, u.dibuat_oleh && pencatat.get(u.dibuat_oleh) && `Dicatat ${pencatat.get(u.dibuat_oleh)}`].filter(Boolean).join(' · ')

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto min-w-0">
          <h1 className="text-xl font-semibold">Keuangan Team Leader</h1>
          <p className="form-ket">Hanya Team Leader yang bisa melihat. Tidak masuk buku resmi sekolah.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setForm('baru')}><Plus aria-hidden="true" /> Catat uang</button>
      </div>
      {galat && <p className="field-error" role="alert">{galat}</p>}

      <dl className="grid gap-3 grid-cols-2 sm:grid-cols-3" aria-label={proyek ? `Jumlah ${nama.get(proyek) ?? 'proyek'}` : 'Jumlah semua proyek'}>
        {([['Uang masuk', total.masuk], ['Uang keluar', total.keluar], ['Sisa', total.sisa]] as const).map(([l, n]) => (
          <div key={l} className={`card space-y-1${l === 'Sisa' ? ' col-span-2 sm:col-span-1' : ''}`}><dt className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>{l}</dt><dd className="num font-semibold text-left angka-sedang" style={l === 'Sisa' ? warnaSisa(n) : undefined}>{formatRupiah(n)}</dd></div>
        ))}
      </dl>

      <section className="card panel" aria-label="Per proyek">
        <div className="panel-kepala"><h2 className="font-semibold mr-auto">Per proyek</h2>{proyek && <button type="button" className="btn btn-sm" onClick={() => pilihProyek('')}>Semua proyek</button>}</div>
        {per.length === 0 ? <p className="panel-isi text-sm">Belum ada proyek.</p> : hp ? (
          <ul className="space-y-2 p-3">
            {per.map((b) => (
              <li key={b.proyek.id}>
                <button type="button" aria-pressed={proyek === b.proyek.id} className={`list-row w-full text-left space-y-1${proyek === b.proyek.id ? ' is-pilih' : ''}`} onClick={() => pilihProyek(proyek === b.proyek.id ? '' : b.proyek.id)}>
                  <span className="flex gap-2 font-semibold text-sm"><span className="mr-auto min-w-0">{b.proyek.nama_sekolah}</span></span>
                  <span className="flex flex-wrap gap-x-3 text-xs"><span>Masuk <span className="num">{formatRupiah(b.masuk)}</span></span><span>Keluar <span className="num">{formatRupiah(b.keluar)}</span></span><span>Sisa <strong className="num" style={warnaSisa(b.sisa)}>{formatRupiah(b.sisa)}</strong></span></span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="lembar-gulir">
            <table className="tabel tabel-rupiah w-full text-sm" aria-label="Uang per proyek">
              <thead><tr><th scope="col" className="kiri">Proyek</th><th scope="col">Catatan</th><th scope="col" className="kanan">Masuk (Rp)</th><th scope="col" className="kanan">Keluar (Rp)</th><th scope="col" className="kanan">Sisa (Rp)</th></tr></thead>
              <tbody>{per.map((b) => (
                <tr key={b.proyek.id} className={proyek === b.proyek.id ? 'is-pilih' : undefined}>
                  <td className="kiri"><button type="button" className="underline text-left" aria-pressed={proyek === b.proyek.id} onClick={() => pilihProyek(proyek === b.proyek.id ? '' : b.proyek.id)}>{b.proyek.nama_sekolah}</button>{b.proyek.diarsipkan_pada && <span className="badge ml-2">Arsip</span>}</td>
                  <td>{b.catatan}</td><td className="kanan">{angkaRupiah(b.masuk)}</td><td className="kanan">{angkaRupiah(b.keluar)}</td><td className="kanan font-semibold" style={warnaSisa(b.sisa)}>{angkaRupiah(b.sisa)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card panel" aria-label="Daftar catatan">
        <div className="panel-kepala"><h2 className="font-semibold mr-auto">{proyek ? `Catatan ${nama.get(proyek) ?? 'proyek'}` : 'Semua catatan'}</h2></div>
        <div className="grid gap-3 p-3 grid-cols-2 lg:grid-cols-4">
          <div className="col-span-2 lg:col-span-1"><label className="label" htmlFor="u-cari">Cari</label><input id="u-cari" className="input" placeholder="Keterangan atau nama" value={cari} onChange={(e) => setCari(e.target.value)} /></div>
          <div className="col-span-2 lg:col-span-1"><label className="label" htmlFor="u-proyek">Proyek</label><select id="u-proyek" className="input" value={proyek} onChange={(e) => pilihProyek(e.target.value)}><option value="">Semua proyek</option>{per.map((b) => <option key={b.proyek.id} value={b.proyek.id}>{b.proyek.nama_sekolah}</option>)}</select></div>
          <div><label className="label" htmlFor="u-jenis">Jenis</label><select id="u-jenis" className="input" value={jenis} onChange={(e) => setJenis(e.target.value as '' | JenisUang)}><option value="">Semua</option><option value="masuk">Uang masuk</option><option value="keluar">Uang keluar</option></select></div>
          <div><label className="label" htmlFor="u-bulan">Bulan</label><input id="u-bulan" type="month" className="input" value={bulan} onChange={(e) => setBulan(e.target.value)} /></div>
        </div>
        {daftar.length === 0 ? <p className="panel-isi text-sm">{lingkup.length ? 'Tidak ada catatan yang cocok.' : 'Belum ada catatan. Tekan "Catat uang" untuk mulai.'}</p> : hp ? (
          <ul className="space-y-2 p-3">
            {daftar.map((u) => (
              <li key={u.id} className="list-row space-y-1 text-sm">
                <div className="flex items-start gap-2"><span className="font-semibold mr-auto min-w-0" style={{ overflowWrap: 'anywhere' }}>{u.uraian}</span><span className={`badge shrink-0 ${u.jenis === 'masuk' ? 'ok' : 'warn'}`}>{u.jenis === 'masuk' ? 'Masuk' : 'Keluar'}</span></div>
                <p className="num font-semibold text-left">{formatRupiah(u.nominal)}</p>
                <p className="form-ket">{formatTanggal(u.tanggal)}{!proyek && ` · ${nama.get(u.proyek_id) ?? ''}`}</p>
                {rincian(u) && <p className="form-ket">{rincian(u)}</p>}
                {aksi(u)}
              </li>
            ))}
          </ul>
        ) : (
          <div className="lembar-gulir">
            <table className="tabel tabel-rupiah w-full text-sm" aria-label="Catatan uang">
              <thead><tr><th scope="col">Tanggal</th>{!proyek && <th scope="col" className="kiri">Proyek</th>}<th scope="col" className="kiri">Keterangan</th><th scope="col" className="kanan">Masuk (Rp)</th><th scope="col" className="kanan">Keluar (Rp)</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
              <tbody>{daftar.map((u) => (
                <tr key={u.id}>
                  <td className="whitespace-nowrap">{formatTanggal(u.tanggal)}</td>{!proyek && <td className="kiri">{nama.get(u.proyek_id)}</td>}
                  <td className="kiri"><span style={{ overflowWrap: 'anywhere' }}>{u.uraian}</span>{rincian(u) && <span className="form-ket block">{rincian(u)}</span>}</td>
                  <td className="kanan">{u.jenis === 'masuk' ? angkaRupiah(u.nominal) : ''}</td><td className="kanan">{u.jenis === 'keluar' ? angkaRupiah(u.nominal) : ''}</td><td>{aksi(u)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {tersaring && daftar.length > 0 && <p className="panel-isi text-sm" role="status">{daftar.length} catatan: masuk <strong className="num">{formatRupiah(jumlah.masuk)}</strong>, keluar <strong className="num">{formatRupiah(jumlah.keluar)}</strong></p>}
      </section>
      {form && <DialogUang proyek={qP.data.filter((p) => !p.diarsipkan_pada || p.id === proyek || (form !== 'baru' && p.id === form.proyek_id))} lama={form === 'baru' ? null : form} proyekAwal={proyek} onTutup={() => setForm(null)} onSimpan={segarkan} />}
    </section>
  )
}
