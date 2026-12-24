import { useState, type FormEvent } from 'react'
import { tanya } from '../../layout/Tanya'
import { useQueryClient } from '@tanstack/react-query'
import { useSesi } from '../../auth/useSesi'
import { Dialog } from '../../layout/Dialog'
import type { Pengguna } from '../../lib/db-types'
import { aturSandi, setAktif, tambahAnggota, useAnggotaKantor } from './api'

export function HalamanAnggota() {
  const { pengguna } = useSesi()
  const qc = useQueryClient()
  const q = useAnggotaKantor()
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [reset, setReset] = useState<Pengguna | null>(null)

  if (!pengguna?.team_leader) return <p className="text-sm">Hanya Team Leader yang bisa mengelola anggota.</p>

  async function kirim(e: FormEvent) {
    e.preventDefault()
    setGalat(null)
    setInfo(null)
    setProses(true)
    try {
      await tambahAnggota({ nama: nama.trim(), email: email.trim(), passwordSementara: sandi })
      setInfo(`${nama.trim()} ditambahkan. Berikan kata sandi sementara kepadanya.`)
      setNama('')
      setEmail('')
      setSandi('')
      await qc.invalidateQueries({ queryKey: ['anggota'] })
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal menambah anggota')
    } finally {
      setProses(false)
    }
  }

  async function ubahAktif(id: string, namaOrang: string, aktif: boolean) {
    const pesan = aktif ? `Aktifkan lagi ${namaOrang}?` : `Nonaktifkan ${namaOrang}? Ia tidak bisa membuka proyek apa pun sampai diaktifkan lagi.`
    if (!await tanya(pesan, { ya: aktif ? 'Aktifkan' : 'Nonaktifkan', bahaya: !aktif })) return
    try {
      await setAktif(id, aktif)
      await qc.invalidateQueries({ queryKey: ['anggota'] })
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal mengubah status')
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-lg font-semibold">Anggota kantor</h1>
      <form onSubmit={kirim} className="card grid gap-3 sm:grid-cols-4 items-end">
        <div>
          <label className="label" htmlFor="ang-nama">Nama</label>
          <input id="ang-nama" className="input" value={nama} onChange={(e) => setNama(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="ang-email">Email</label>
          <input id="ang-email" type="email" className="input" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="ang-sandi">Kata sandi sementara</label>
          <input id="ang-sandi" className="input" autoComplete="new-password" value={sandi} onChange={(e) => setSandi(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={proses || !nama || !email || !sandi}>
          {proses ? 'Memproses…' : 'Tambah anggota'}
        </button>
      </form>
      {galat && <p className="field-error" role="alert">{galat}</p>}
      {info && <p className="badge ok" role="status">{info}</p>}
      <div className="space-y-2">
        {q.data?.map((o) => (
          <div key={o.id} className="list-row flex flex-wrap items-center gap-2">
            <span className="font-medium">{o.nama}</span>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{o.email}</span>
            {o.team_leader && <span className="badge info">Team Leader</span>}
            {!o.aktif && <span className="badge bad">Nonaktif</span>}
            {o.id !== pengguna.id && (
              <span className="ml-auto flex flex-wrap gap-2">
              {!o.team_leader && <button type="button" className="btn btn-sm" aria-label={`Atur kata sandi ${o.nama}`} onClick={() => { setInfo(null); setGalat(null); setReset(o) }}>Atur kata sandi</button>}
              <button type="button" className={`btn btn-sm${o.aktif ? ' btn-danger' : ''}`}
                onClick={() => void ubahAktif(o.id, o.nama, !o.aktif)}>
                {o.aktif ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
              </span>
            )}
          </div>
        ))}
      </div>
      {reset && <DialogSandi orang={reset} onTutup={() => setReset(null)} onSelesai={() => { setInfo(`Kata sandi ${reset.nama} sudah diganti. Sampaikan kata sandi sementaranya, lalu minta ia menggantinya sendiri.`); setReset(null) }} />}
    </section>
  )
}

/** Kata sandi sementara baru untuk anggota yang lupa. */
function DialogSandi({ orang, onTutup, onSelesai }: { orang: Pengguna; onTutup: () => void; onSelesai: () => void }) {
  const [sandi, setSandi] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  async function kirim(e: FormEvent) {
    e.preventDefault()
    if (sandi.length < 8) return setGalat('Minimal 8 karakter')
    setGalat(null); setProses(true)
    try { await aturSandi(orang.id, sandi); onSelesai() }
    catch (err) { setGalat(err instanceof Error ? err.message : 'Gagal mengatur kata sandi') }
    finally { setProses(false) }
  }
  return (
    <Dialog judul={`Atur kata sandi ${orang.nama}`} lebar="max-w-md" onTutup={onTutup}>
      <form onSubmit={kirim} className="space-y-3" noValidate>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Kata sandi lama langsung tidak berlaku. Pekerjaan dan datanya tidak berubah.</p>
        <div>
          <label className="label" htmlFor="reset-sandi">Kata sandi sementara baru</label>
          <input id="reset-sandi" className="input" autoComplete="new-password" value={sandi} aria-invalid={!!galat || undefined} onChange={(e) => setSandi(e.target.value)} />
          {galat && <p className="field-error" role="alert">{galat}</p>}
        </div>
        <div className="flex justify-end"><button type="submit" className="btn btn-primary" disabled={proses}>{proses ? 'Menyimpan…' : 'Simpan kata sandi'}</button></div>
      </form>
    </Dialog>
  )
}
