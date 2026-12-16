// Dokumen proyek: repositori berkas & gambar proyek, plus foto eksterior bangunan (tampak depan/belakang/kanan/kiri).
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useSesi } from '../../auth/useSesi'
import type { Foto } from '../../lib/db-types'
import { formatTanggal } from '../../lib/format'
import { Dialog } from '../../layout/Dialog'
import { useFoto, useUrlTanda } from '../pengawasan/api-foto'
import { tanggalLokal } from '../pengawasan/FotoTanggal'
import { LABEL_TAHAP } from '../pengawasan/foto-core'
import { useProyek } from '../proyek/api'
import { bisa } from '../tim/akses-core'
import { useAnggotaKantor } from '../tim/api'
import { useJabatan } from '../tim/useJabatan'
import { hapusBerkasProyek, pasangFotoEksterior, SISI_EKSTERIOR, unggahBerkas, urlUnduh, useBerkas, useFotoEksterior, type BerkasProyek, type SisiEksterior } from './api-berkas'
import { FOLDER_BERKAS, formatUkuran, validasiBerkas, type FolderBerkas } from './berkas-core'

const labelFoto = (f: Pick<Foto, 'tahap' | 'keterangan'>) => [LABEL_TAHAP[f.tahap], f.keterangan || null].filter(Boolean).join(' · ')

function FotoEksterior({ proyekId, boleh }: { proyekId: string; boleh: boolean }) {
  const qc = useQueryClient()
  const semua = useFoto(proyekId).data ?? []
  const pasang = useFotoEksterior(proyekId).data ?? []
  const url = useUrlTanda(semua.map((f) => f.path_thumb)).data
  const [pilih, setPilih] = useState<{ sisi: SisiEksterior; label: string } | null>(null)
  const [galat, setGalat] = useState<string | null>(null)
  // Foto kondisi 0% di atas, sisanya urut terbaru.
  const calon = [...semua].sort((a, b) => Number(b.tahap === 'nol') - Number(a.tahap === 'nol') || b.dibuat_pada.localeCompare(a.dibuat_pada))
  async function atur(sisi: SisiEksterior, fotoId: string | null) {
    setGalat(null)
    try {
      await pasangFotoEksterior(proyekId, sisi, fotoId)
      await qc.invalidateQueries({ queryKey: ['foto-eksterior', proyekId] })
      setPilih(null)
    } catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal menyimpan') }
  }
  return (
    <section className="card space-y-3" aria-label="Foto eksterior bangunan">
      <div>
        <h2 className="font-semibold">Foto eksterior bangunan</h2>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Dicetak di laporan pendahuluan (kondisi eksisting). Pilih dari galeri; unggah foto baru lewat Galeri foto dengan kategori Eksisting.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SISI_EKSTERIOR.map(([sisi, label]) => {
          const f = semua.find((x) => x.id === pasang.find((p) => p.sisi === sisi)?.foto_id)
          const src = f ? url?.get(f.path_thumb) : undefined
          return (
            <figure key={sisi} className="space-y-1" style={{ margin: 0 }}>
              {f && src ? <img src={src} alt={`${label} · ${labelFoto(f)}`} className="aspect-[4/3] w-full rounded object-cover" />
                : <div className="aspect-[4/3] w-full rounded flex items-center justify-center text-xs" style={{ background: 'var(--bg-hover)', color: 'var(--text-secondary)' }}>{f ? 'Memuat…' : 'Belum dipilih'}</div>}
              <figcaption className="text-sm font-medium">{label}</figcaption>
              {boleh && (
                <div className="flex gap-1">
                  <button type="button" className="btn btn-sm" onClick={() => setPilih({ sisi, label })}>
                    <span className="sr-only">{f ? 'Ganti' : 'Pilih'} foto {label.toLowerCase()}</span><span aria-hidden="true">{f ? 'Ganti' : 'Pilih'}</span>
                  </button>
                  {f && <button type="button" className="btn btn-sm btn-ghost" aria-label={`Lepas foto ${label.toLowerCase()}`} onClick={() => void atur(sisi, null)}>Lepas</button>}
                </div>
              )}
            </figure>
          )
        })}
      </div>
      {galat && <p className="field-error" role="alert">{galat}</p>}
      {pilih && (
        <Dialog judul={`Pilih foto ${pilih.label.toLowerCase()}`} onTutup={() => setPilih(null)}>
          {calon.length === 0 ? <p className="text-sm">Belum ada foto di galeri proyek.</p> : (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {calon.map((f) => {
                const src = url?.get(f.path_thumb)
                return (
                  <li key={f.id}>
                    <button type="button" className="block w-full text-left" aria-label={`Pakai foto ${labelFoto(f)}`} onClick={() => void atur(pilih.sisi, f.id)}>
                      {src ? <img src={src} alt="" className="aspect-square w-full rounded object-cover" /> : <div className="aspect-square w-full rounded" style={{ background: 'var(--bg-hover)' }} />}
                      <span className="mt-1 block truncate text-xs" style={{ color: 'var(--text-secondary)' }}>{labelFoto(f)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Dialog>
      )}
    </section>
  )
}

export function HalamanDokumenProyek() {
  const proyekId = useParams().id!
  const qc = useQueryClient()
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const tl = !!pengguna?.team_leader
  const nama = useProyek(proyekId).data?.proyek.nama_sekolah ?? ''
  const q = useBerkas(proyekId)
  const anggota = useAnggotaKantor().data ?? []
  const [folder, setFolder] = useState<FolderBerkas | 'semua'>('semua')
  const [cari, setCari] = useState('')
  const [tujuan, setTujuan] = useState<FolderBerkas>('lainnya')
  const [proses, setProses] = useState<string | null>(null)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string }[]>([])
  const semua = q.data ?? []
  const tampil = useMemo(() => {
    const k = cari.trim().toLowerCase()
    return semua.filter((b) => (folder === 'semua' || b.folder === folder) && (!k || `${b.nama} ${b.keterangan}`.toLowerCase().includes(k)))
  }, [semua, folder, cari])
  const segarkan = () => qc.invalidateQueries({ queryKey: ['berkas-proyek', proyekId] })

  async function unggah(files: File[]) {
    const hasil: { ok: boolean; teks: string }[] = []
    let n = 0
    for (const f of files) {
      n++
      const g = validasiBerkas(f)
      if (g) { hasil.push({ ok: false, teks: g }); continue }
      setProses(`Mengunggah ${n}/${files.length}…`)
      try { await unggahBerkas(proyekId, f, tujuan); hasil.push({ ok: true, teks: `${f.name} terunggah.` }) }
      catch (e) { hasil.push({ ok: false, teks: e instanceof Error ? e.message : `${f.name} gagal diunggah.` }) }
    }
    setProses(null)
    setPesan(hasil)
    await segarkan()
  }
  async function unduh(b: BerkasProyek) {
    // Tautan bertanda membawa header unduhan (attachment), jadi membukanya di tab yang sama langsung mengunduh tanpa
    // meninggalkan halaman. window.open setelah await diblokir Safari iPhone sebagai pop-up.
    try {
      const a = document.createElement('a')
      a.href = await urlUnduh(b)
      a.rel = 'noopener'
      a.download = b.nama
      a.click()
    } catch (e) { setPesan([{ ok: false, teks: e instanceof Error ? e.message : 'Gagal mengunduh' }]) }
  }
  async function hapus(b: BerkasProyek) {
    if (!window.confirm(`Hapus ${b.nama}? Berkas tidak bisa dikembalikan.`)) return
    try { await hapusBerkasProyek(b); await segarkan() } catch (e) { setPesan([{ ok: false, teks: e instanceof Error ? e.message : 'Gagal menghapus' }]) }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Dokumen proyek · {nama}</h1>
        <Link to={`/proyek/${proyekId}/galeri`} className="btn btn-sm btn-ghost">Galeri foto</Link>
        <Link to={`/proyek/${proyekId}`} className="btn btn-sm">Kembali ke proyek</Link>
      </div>

      <FotoEksterior proyekId={proyekId} boleh={bisa({ teamLeader: tl, jabatan }, 'unggah_foto')} />

      <section className="card space-y-3" aria-label="Berkas proyek">
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="font-semibold mr-auto">Berkas proyek</h2>
          <div><label className="label" htmlFor="dok-folder">Folder unggahan</label>
            <select id="dok-folder" className="input" value={tujuan} disabled={!!proses} onChange={(e) => setTujuan(e.target.value as FolderBerkas)}>
              {(Object.keys(FOLDER_BERKAS) as FolderBerkas[]).map((f) => <option key={f} value={f}>{FOLDER_BERKAS[f]}</option>)}
            </select></div>
          <label className={`btn btn-primary cursor-pointer focus-within:ring-2 ${proses ? 'opacity-60 pointer-events-none' : ''}`}>
            {proses ?? 'Unggah berkas'}
            <input type="file" multiple className="sr-only" aria-label="Unggah berkas" disabled={!!proses}
              onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ''; if (f.length) void unggah(f) }} />
          </label>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Kontrak, SK, gambar kerja, dokumen administrasi, laporan, atau foto lain. Maksimal 20 MB per berkas; semua anggota proyek bisa melihat.</p>
        {pesan.length > 0 && (
          <ul className="space-y-1" aria-live="polite">
            {pesan.map((p, i) => <li key={i} className={p.ok ? 'text-sm' : 'field-error'}>{p.teks}</li>)}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {(['semua', ...Object.keys(FOLDER_BERKAS)] as (FolderBerkas | 'semua')[]).map((f) => {
            const n = f === 'semua' ? semua.length : semua.filter((b) => b.folder === f).length
            return (
              <button key={f} type="button" className={`btn btn-sm ${folder === f ? '' : 'btn-ghost'}`} aria-pressed={folder === f} onClick={() => setFolder(f)}>
                {f === 'semua' ? 'Semua' : FOLDER_BERKAS[f]} <span className="num">({n})</span>
              </button>
            )
          })}
          <div className="ml-auto"><label className="sr-only" htmlFor="dok-cari">Cari berkas</label>
            <input id="dok-cari" className="input" type="search" placeholder="Cari berkas" value={cari} onChange={(e) => setCari(e.target.value)} /></div>
        </div>
        {q.isLoading ? <div className="h-24 animate-pulse rounded" style={{ background: 'var(--bg-hover)' }} aria-label="Memuat berkas" />
          : q.isError ? <p className="field-error" role="alert">Daftar berkas tidak bisa dimuat.</p>
          : (
            <ul className="divide-y" aria-label="Daftar berkas" style={{ borderColor: 'var(--border-subtle)' }}>
              {tampil.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-2 py-2">
                  <div className="mr-auto min-w-0">
                    <p className="truncate text-sm font-medium">{b.nama}</p>
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <span className="badge">{FOLDER_BERKAS[b.folder]}</span> <span className="num">{formatUkuran(b.ukuran_byte)}</span> · {anggota.find((a) => a.id === b.dibuat_oleh)?.nama ?? 'Anggota'} · {formatTanggal(tanggalLokal(b.dibuat_pada))}
                    </p>
                  </div>
                  <button type="button" className="btn btn-sm" aria-label={`Unduh ${b.nama}`} onClick={() => void unduh(b)}>Unduh</button>
                  {(tl || b.dibuat_oleh === pengguna?.id) && (
                    <button type="button" className="btn btn-sm btn-ghost" aria-label={`Hapus ${b.nama}`} onClick={() => void hapus(b)}>Hapus</button>
                  )}
                </li>
              ))}
              {tampil.length === 0 && <li className="py-3 text-sm" style={{ color: 'var(--text-secondary)' }}>{semua.length ? 'Tidak ada berkas yang cocok.' : 'Belum ada berkas. Unggah dokumen proyek di sini.'}</li>}
            </ul>
          )}
      </section>
    </section>
  )
}
