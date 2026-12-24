import { useState, type FormEvent } from 'react'
import { tanya } from '../../layout/Tanya'
import { useQueryClient } from '@tanstack/react-query'
import { useSesi } from '../../auth/useSesi'
import { Dialog } from '../../layout/Dialog'
import type { Pengguna } from '../../lib/db-types'
import { formatTanggal } from '../../lib/format'
import { useDaftarProyek } from '../proyek/api'
import { aturSandi, gantiPetugas, setAktif, setTeamLeader, tambahAnggota, useAktivitasAnggota, useAnggotaKantor, usePenugasanSemua } from './api'
import { jumlahSekolah } from './petugas-core'
import { PetugasSekolah } from './PetugasSekolah'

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
  const tl = !!pengguna?.team_leader
  const aktivitas = useAktivitasAnggota(tl).data
  const tugas = usePenugasanSemua(tl).data ?? []
  const berjalan = new Set((useDaftarProyek().data ?? []).filter((p) => !p.diarsipkan_pada).map((p) => p.id))
  const beban = (id: string) => jumlahSekolah(tugas, id, berjalan)
  const [ganti, setGanti] = useState<Pengguna | null>(null)
  const [reset, setReset] = useState<Pengguna | null>(null)

  if (!pengguna || !tl) return <p className="text-sm">Hanya Team Leader yang bisa mengelola anggota.</p>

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

  async function ubah(tanyaan: string, opsi: { ya: string; bahaya?: boolean }, kerjakan: () => Promise<void>) {
    if (!await tanya(tanyaan, opsi)) return
    setGalat(null); setInfo(null)
    try {
      await kerjakan()
      await qc.invalidateQueries({ queryKey: ['anggota'] })
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal menyimpan')
    }
  }
  const ubahAktif = (o: Pengguna) => {
    const n = beban(o.id)
    return ubah(o.aktif
      ? `Nonaktifkan ${o.nama}? Ia tidak bisa membuka proyek apa pun sampai diaktifkan lagi.${n ? ` Ia masih bertugas di ${n} sekolah; pakai "Ganti orang" dulu supaya tugasnya ada yang meneruskan.` : ''}`
      : `Aktifkan lagi ${o.nama}?`, { ya: o.aktif ? 'Nonaktifkan' : 'Aktifkan', bahaya: o.aktif }, () => setAktif(o.id, !o.aktif))
  }
  const ubahPeran = (o: Pengguna) => ubah(o.team_leader
    ? `Cabut peran Team Leader ${o.nama}? Ia hanya bisa membuka sekolah yang ditugaskan kepadanya.`
    : `Jadikan ${o.nama} Team Leader? Ia bisa melihat dan mengatur semua proyek, tim, dan Keuangan Team Leader.`,
  { ya: o.team_leader ? 'Cabut' : 'Jadikan', bahaya: o.team_leader }, () => setTeamLeader(o.id, !o.team_leader))

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Pengaturan tim</h1>
        <p className="form-ket">Atur siapa bertugas di sekolah mana, dan siapa saja anggota kantor.</p>
      </div>
      <PetugasSekolah />
      <section className="space-y-3" aria-label="Anggota kantor">
      <h2 className="font-semibold">Anggota kantor</h2>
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
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2"><span className="font-medium">{o.nama}</span>
                {o.team_leader && <span className="badge info">Team Leader</span>}
                {!o.aktif && <span className="badge bad">Nonaktif</span>}</p>
              <p className="form-ket" style={{ overflowWrap: 'anywhere' }}>{o.email}</p>
              <p className="form-ket">{o.team_leader ? 'Semua sekolah' : `${beban(o.id)} sekolah`}{aktivitas && ` · ${aktivitas.get(o.id) ? `Terakhir mengisi ${formatTanggal(aktivitas.get(o.id)!)}` : 'Belum pernah mengisi data'}`}</p>
            </div>
            {o.id !== pengguna.id && (
              <span className="ml-auto flex flex-wrap gap-2">
              {!o.team_leader && beban(o.id) > 0 && <button type="button" className="btn btn-sm" aria-label={`Ganti ${o.nama} dengan orang lain`} onClick={() => { setInfo(null); setGalat(null); setGanti(o) }}>Ganti orang</button>}
              {!o.team_leader && <button type="button" className="btn btn-sm" aria-label={`Atur kata sandi ${o.nama}`} onClick={() => { setInfo(null); setGalat(null); setReset(o) }}>Atur kata sandi</button>}
              {(o.aktif || o.team_leader) && <button type="button" className="btn btn-sm" aria-label={o.team_leader ? `Cabut Team Leader ${o.nama}` : `Jadikan ${o.nama} Team Leader`} onClick={() => void ubahPeran(o)}>{o.team_leader ? 'Cabut Team Leader' : 'Jadikan Team Leader'}</button>}
              <button type="button" className={`btn btn-sm${o.aktif ? ' btn-danger' : ''}`} aria-label={`${o.aktif ? 'Nonaktifkan' : 'Aktifkan'} ${o.nama}`}
                onClick={() => void ubahAktif(o)}>
                {o.aktif ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
              </span>
            )}
          </div>
        ))}
      </div>
      </section>
      {ganti && <DialogGanti orang={ganti} jumlah={beban(ganti.id)} pilihan={(q.data ?? []).filter((o) => o.aktif && !o.team_leader && o.id !== ganti.id)} onTutup={() => setGanti(null)}
        onSelesai={async (ke) => { setInfo(`Tugas ${ganti.nama} sudah dipindah ke ${ke}.`); setGanti(null); await qc.invalidateQueries({ queryKey: ['penugasan'] }) }} />}
      {reset && <DialogSandi orang={reset} onTutup={() => setReset(null)} onSelesai={() => { setInfo(`Kata sandi ${reset.nama} sudah diganti. Sampaikan kata sandi sementaranya, lalu minta ia menggantinya sendiri.`); setReset(null) }} />}
    </section>
  )
}

/** Pindahkan semua tugas satu orang ke orang lain. */
function DialogGanti({ orang, jumlah, pilihan, onTutup, onSelesai }: { orang: Pengguna; jumlah: number; pilihan: Pengguna[]; onTutup: () => void; onSelesai: (nama: string) => Promise<void> }) {
  const [ke, setKe] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  async function kirim(e: FormEvent) {
    e.preventDefault()
    const baru = pilihan.find((o) => o.id === ke)
    if (!baru) return setGalat('Pilih penggantinya')
    setGalat(null); setProses(true)
    try { await gantiPetugas(orang.id, baru.id); await onSelesai(baru.nama) }
    catch (err) { setGalat(err instanceof Error ? err.message : 'Gagal mengganti'); setProses(false) }
  }
  return (
    <Dialog judul={`Ganti ${orang.nama}`} lebar="max-w-md" onTutup={onTutup}>
      <form onSubmit={(e) => void kirim(e)} className="space-y-3" noValidate>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Tugas di {jumlah} sekolah pindah ke penggantinya dengan jabatan yang sama. Data yang sudah diisi {orang.nama} tetap ada.</p>
        <div>
          <label className="label" htmlFor="ganti-ke">Pengganti</label>
          <select id="ganti-ke" className="input" value={ke} aria-invalid={!!galat || undefined} onChange={(e) => setKe(e.target.value)}><option value="">Pilih orang</option>{pilihan.map((o) => <option key={o.id} value={o.id}>{o.nama}</option>)}</select>
          {galat && <p className="field-error" role="alert">{galat}</p>}
        </div>
        <div className="flex justify-end"><button type="submit" className="btn btn-primary" disabled={proses}>{proses ? 'Memindahkan…' : 'Pindahkan tugas'}</button></div>
      </form>
    </Dialog>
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
