// Siapa bertugas di sekolah mana: satu tabel untuk semua sekolah. Atur per sel, atau centang beberapa sekolah lalu tugaskan sekaligus.
import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Dialog } from '../../layout/Dialog'
import { GalatMuat } from '../../layout/GalatMuat'
import { useLayarHp } from '../../layout/useLayarHp'
import { JABATAN, type Jabatan, type Pengguna, type Proyek } from '../../lib/db-types'
import { useDaftarProyek } from '../proyek/api'
import { LABEL_JABATAN } from './akses-core'
import { ubahPetugas, useAnggotaKantor, usePenugasanSemua } from './api'
import { bedaPetugas, jumlahSekolah, tugasBaru, type Petugas } from './petugas-core'

export function PetugasSekolah() {
  const qc = useQueryClient()
  const hp = useLayarHp()
  const qP = useDaftarProyek()
  const qA = useAnggotaKantor()
  const qT = usePenugasanSemua(true)
  const [cari, setCari] = useState('')
  const [pilih, setPilih] = useState<ReadonlySet<string>>(new Set())
  const [atur, setAtur] = useState<{ proyek: Proyek; jabatan: Jabatan } | null>(null)
  if (qP.isLoading || qA.isLoading || qT.isLoading) return <div className="card animate-pulse h-32" aria-label="Memuat petugas" />
  if (!qP.data || !qA.data || !qT.data) return <GalatMuat teks="Petugas sekolah tidak bisa dimuat." />

  const semua = qP.data.filter((p) => !p.diarsipkan_pada)
  const tugas = qT.data
  const orang = new Map(qA.data.map((a) => [a.id, a]))
  const kandidat = qA.data.filter((a) => a.aktif && !a.team_leader)
  const berjalan = new Set(semua.map((p) => p.id))
  const beban = (id: string) => jumlahSekolah(tugas, id, berjalan)
  const isi = (p: string, j: Jabatan) => tugas.filter((t) => t.proyek_id === p && t.jabatan === j).flatMap((t) => orang.get(t.pengguna_id) ?? [])
  const kata = cari.trim().toLowerCase()
  const tampil = semua.filter((p) => !kata || p.nama_sekolah.toLowerCase().includes(kata) || p.npsn.includes(kata) || JABATAN.some((j) => isi(p.id, j).some((o) => o.nama.toLowerCase().includes(kata))))
  const terpilih = tampil.filter((p) => pilih.has(p.id)).map((p) => p.id)
  const segarkan = () => qc.invalidateQueries({ queryKey: ['penugasan'] })
  const centang = (id: string, ya: boolean) => setPilih((s) => { const b = new Set(s); if (ya) b.add(id); else b.delete(id); return b })
  const kotak = (p: Proyek) => <input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent-primary)' }} aria-label={`Pilih ${p.nama_sekolah}`} checked={pilih.has(p.id)} onChange={(e) => centang(p.id, e.target.checked)} />
  const sel = (p: Proyek, j: Jabatan) => {
    const xs = isi(p.id, j)
    return (
      <button type="button" className={`btn btn-sm${xs.length ? ' btn-ghost' : ''} max-w-full`} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 32, textAlign: 'left' }} aria-label={`Atur ${LABEL_JABATAN[j].toLowerCase()} ${p.nama_sekolah}: ${xs.map((o) => o.nama).join(', ') || 'belum ada'}`} onClick={() => setAtur({ proyek: p, jabatan: j })}>
        {xs.length ? xs.map((o) => (o.aktif ? o.nama : `${o.nama} (nonaktif)`)).join(', ') : 'Pilih orang'}
      </button>
    )
  }
  return (
    <section className="card panel" aria-label="Petugas per sekolah">
      <div className="panel-kepala"><h2 className="font-semibold mr-auto">Petugas per sekolah</h2><span className="form-ket">{semua.length} sekolah</span></div>
      {semua.length === 0 ? <p className="panel-isi text-sm">Belum ada proyek.</p> : <>
        <div className="p-3 space-y-3">
          <p className="form-ket">Klik nama untuk mengganti petugas. Untuk menugaskan satu orang ke banyak sekolah, centang sekolahnya dulu.</p>
          <div><label className="label" htmlFor="pt-cari">Cari</label><input id="pt-cari" className="input" placeholder="Nama sekolah, NPSN, atau orang" value={cari} onChange={(e) => setCari(e.target.value)} /></div>
          {terpilih.length > 0 && <TugaskanBanyak jumlah={terpilih.length} kandidat={kandidat} beban={beban} onBatal={() => setPilih(new Set())}
            onTugaskan={async (id, j) => { await ubahPetugas(tugasBaru(tugas, terpilih, id, j), []); await segarkan(); setPilih(new Set()) }} />}
        </div>
        {tampil.length === 0 ? <p className="panel-isi text-sm">Tidak ada sekolah yang cocok.</p> : hp ? (
          <ul className="space-y-2 px-3 pb-3">
            {tampil.map((p) => (
              <li key={p.id} className="list-row space-y-1 text-sm">
                <label className="flex items-center gap-2 font-semibold">{kotak(p)}<span className="min-w-0">{p.nama_sekolah}</span></label>
                {JABATAN.map((j) => <div key={j} className="flex items-center gap-2"><span className="form-ket" style={{ width: 84, flexShrink: 0 }}>{LABEL_JABATAN[j]}</span>{sel(p, j)}</div>)}
              </li>
            ))}
          </ul>
        ) : (
          <div className="lembar-gulir">
            <table className="tabel w-full text-sm" aria-label="Petugas per sekolah">
              <thead><tr>
                <th className="kolom-pilih"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent-primary)' }} aria-label="Pilih semua sekolah" checked={terpilih.length === tampil.length} onChange={(e) => setPilih(new Set(e.target.checked ? tampil.map((p) => p.id) : []))} /></th>
                <th scope="col">Sekolah</th>{JABATAN.map((j) => <th key={j} scope="col">{LABEL_JABATAN[j]}</th>)}
              </tr></thead>
              <tbody>{tampil.map((p) => (
                <tr key={p.id} className={pilih.has(p.id) ? 'is-pilih' : undefined}><td className="kolom-pilih">{kotak(p)}</td><td className="font-medium">{p.nama_sekolah}</td>{JABATAN.map((j) => <td key={j}>{sel(p, j)}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </>}
      {atur && <DialogPetugas proyek={atur.proyek} jabatan={atur.jabatan} kandidat={kandidat} tugas={tugas} beban={beban} lama={isi(atur.proyek.id, atur.jabatan)} onTutup={() => setAtur(null)} onSimpan={segarkan} />}
    </section>
  )
}

function TugaskanBanyak({ jumlah, kandidat, beban, onTugaskan, onBatal }: { jumlah: number; kandidat: Pengguna[]; beban: (id: string) => number; onTugaskan: (id: string, j: Jabatan) => Promise<void>; onBatal: () => void }) {
  const [id, setId] = useState('')
  const [j, setJ] = useState<Jabatan>('pengawas')
  const [galat, setGalat] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  async function kirim(e: FormEvent) {
    e.preventDefault()
    if (!id) return setGalat('Pilih orangnya dulu')
    setProses(true); setGalat(null)
    try { await onTugaskan(id, j) } catch (err) { setGalat(err instanceof Error ? err.message : 'Gagal menugaskan'); setProses(false) }
  }
  return (
    <form className="grup-form grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end" aria-label="Tugaskan ke sekolah terpilih" noValidate onSubmit={(e) => void kirim(e)}>
      <p className="font-semibold text-sm sm:col-span-3" role="status">{jumlah} sekolah dipilih</p>
      <div><label className="label" htmlFor="tb-orang">Orang</label><select id="tb-orang" className="input" value={id} onChange={(e) => { setId(e.target.value); setGalat(null) }}><option value="">Pilih orang</option>{kandidat.map((o) => <option key={o.id} value={o.id}>{o.nama} ({beban(o.id)} sekolah)</option>)}</select></div>
      <div><label className="label" htmlFor="tb-jabatan">Sebagai</label><select id="tb-jabatan" className="input" value={j} onChange={(e) => setJ(e.target.value as Jabatan)}>{JABATAN.map((x) => <option key={x} value={x}>{LABEL_JABATAN[x]}</option>)}</select></div>
      <div className="flex gap-2"><button type="submit" className="btn btn-primary" disabled={proses}>{proses ? 'Menyimpan…' : 'Tugaskan'}</button><button type="button" className="btn" disabled={proses} onClick={onBatal}>Batal</button></div>
      {galat && <p className="field-error sm:col-span-3" role="alert">{galat}</p>}
    </form>
  )
}

function DialogPetugas({ proyek, jabatan, kandidat, tugas, lama, beban, onTutup, onSimpan }: {
  proyek: Proyek; jabatan: Jabatan; kandidat: Pengguna[]; tugas: Petugas[]; lama: Pengguna[]; beban: (id: string) => number; onTutup: () => void; onSimpan: () => Promise<unknown>
}) {
  const [pilih, setPilih] = useState(lama.map((o) => o.id))
  const [galat, setGalat] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  // Yang sudah bertugas tetap tampil walau nonaktif atau sekarang Team Leader, supaya bisa dicabut
  const daftar = [...kandidat, ...lama.filter((o) => !kandidat.some((k) => k.id === o.id))]
  async function kirim(e: FormEvent) {
    e.preventDefault()
    const { tambah, cabut } = bedaPetugas(tugas, proyek.id, jabatan, pilih)
    setProses(true); setGalat(null)
    try { if (tambah.length || cabut.length) await ubahPetugas(tambah, cabut); onTutup(); await onSimpan() }
    catch (err) { setGalat(err instanceof Error ? err.message : 'Gagal menyimpan'); setProses(false); void onSimpan() }
  }
  return (
    <Dialog judul={`${LABEL_JABATAN[jabatan]} ${proyek.nama_sekolah}`} lebar="max-w-md" onTutup={onTutup}>
      <form className="space-y-3" onSubmit={(e) => void kirim(e)}>
        {daftar.length === 0 ? <p className="text-sm">Belum ada anggota. Tambahkan dulu di bagian Anggota.</p> : (
          <ul className="space-y-1">{daftar.map((o) => (
            <li key={o.id}><label className="list-row flex items-center gap-3 cursor-pointer text-sm">
              <input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent-primary)' }} checked={pilih.includes(o.id)} onChange={(e) => setPilih((x) => (e.target.checked ? [...x, o.id] : x.filter((y) => y !== o.id)))} />
              <span className="mr-auto min-w-0">{o.nama}{!o.aktif && <span className="badge bad ml-2">Nonaktif</span>}</span><span className="form-ket">{beban(o.id)} sekolah</span>
            </label></li>
          ))}</ul>
        )}
        {galat && <p className="field-error" role="alert">{galat}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn" disabled={proses} onClick={onTutup}>Batal</button><button type="submit" className="btn btn-primary" disabled={proses || !daftar.length}>{proses ? 'Menyimpan…' : 'Simpan'}</button></div>
      </form>
    </Dialog>
  )
}
