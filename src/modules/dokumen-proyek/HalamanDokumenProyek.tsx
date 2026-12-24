// Dokumen proyek: repositori berkas & gambar proyek (unggah banyak lewat popup, pindah kategori dengan seret), plus foto
// eksterior per bangunan (tampak depan/belakang/kanan/kiri).
import { useMemo, useState } from 'react'
import { tanya } from '../../layout/Tanya'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { GalatMuat } from '../../layout/GalatMuat'
import { useSesi } from '../../auth/useSesi'
import type { Foto } from '../../lib/db-types'
import { formatTanggal } from '../../lib/format'
import { Dialog } from '../../layout/Dialog'
import { aksiAda } from '../../layout/MenuAksi'
import { usePilihBaris } from '../../layout/PilihBaris'
import { ringkasHasil, satuPerSatu } from '../../layout/pilih-baris-core'
import { useFoto, useUrlTanda } from '../pengawasan/api-foto'
import { tanggalLokal } from '../pengawasan/FotoTanggal'
import { LABEL_TAHAP } from '../pengawasan/foto-core'
import { bisa } from '../tim/akses-core'
import { useAnggotaKantor } from '../tim/api'
import { useJabatan } from '../tim/useJabatan'
import { hapusBerkasProyek, pasangFotoEksterior, SISI_EKSTERIOR, ubahBerkas, ubahNamaBangunan, unggahBerkas, urlUnduh, useBerkas, useFotoEksterior, type BerkasProyek, type SisiEksterior } from './api-berkas'
import { daftarBangunan, FOLDER_BERKAS, formatUkuran, namaBangunanBaru, type FolderBerkas } from './berkas-core'
import { DialogUnggahBerkas } from './DialogUnggahBerkas'

const labelFoto = (f: Pick<Foto, 'tahap' | 'keterangan'>) => [LABEL_TAHAP[f.tahap], f.keterangan || null].filter(Boolean).join(' · ')

function FotoEksterior({ proyekId, boleh }: { proyekId: string; boleh: boolean }) {
  const qc = useQueryClient()
  const semua = useFoto(proyekId).data ?? []
  const pasang = useFotoEksterior(proyekId).data ?? []
  const url = useUrlTanda(semua.map((f) => f.path_thumb)).data
  const [baru, setBaru] = useState<string[]>([])
  const [nama, setNama] = useState<Record<string, string>>({})
  const [pilih, setPilih] = useState<{ bangunan: string; sisi: SisiEksterior; label: string } | null>(null)
  const [galat, setGalat] = useState<string | null>(null)
  const bangunan = daftarBangunan(pasang, baru)
  // Foto kondisi 0% di atas, sisanya urut terbaru.
  const calon = [...semua].sort((a, b) => Number(b.tahap === 'nol') - Number(a.tahap === 'nol') || b.dibuat_pada.localeCompare(a.dibuat_pada))
  const segarkan = () => qc.invalidateQueries({ queryKey: ['foto-eksterior', proyekId] })
  async function atur(b: string, sisi: SisiEksterior, fotoId: string | null) {
    setGalat(null)
    try {
      await pasangFotoEksterior(proyekId, b, sisi, fotoId)
      await segarkan()
      setPilih(null)
    } catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal menyimpan') }
  }
  async function gantiNama(lama: string) {
    const t = (nama[lama] ?? lama).trim().slice(0, 60)
    setNama(({ [lama]: _, ...n }) => n)
    if (!t || t === lama) return
    if (bangunan.includes(t)) { setGalat(`Nama ${t} sudah dipakai bangunan lain.`); return }
    setGalat(null)
    // Bangunan yang belum punya foto cukup diganti di layar; yang sudah tersimpan ikut diganti di database.
    if (pasang.some((x) => x.bangunan === lama)) {
      try { await ubahNamaBangunan(proyekId, lama, t); await segarkan() } catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal mengganti nama'); return }
    }
    setBaru((xs) => xs.map((x) => (x === lama ? t : x)))
  }
  return (
    <section className="card space-y-3" aria-label="Foto eksterior bangunan">
      <div className="flex flex-wrap items-start gap-2">
        <div className="mr-auto">
          <h2 className="font-semibold">Foto eksterior bangunan</h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Dicetak di laporan pendahuluan (kondisi eksisting). Pilih dari galeri; unggah foto baru lewat Galeri foto dengan kategori Eksisting. Sekolah dengan beberapa bangunan: tambah bangunan, tiap bangunan punya empat tampak.</p>
        </div>
        {boleh && <button type="button" className="btn btn-sm" onClick={() => setBaru((xs) => [...xs, namaBangunanBaru(bangunan)])}>Tambah bangunan</button>}
      </div>
      {bangunan.map((b, ib) => (
        <div key={b} className="space-y-2" role="group" aria-label={b}>
          {boleh ? (
            <div className="max-w-xs">
              <label className="label" htmlFor={`bgn-${ib}`}>Nama bangunan {ib + 1}</label>
              <input id={`bgn-${ib}`} className="input" maxLength={60} value={nama[b] ?? b} onChange={(e) => setNama((n) => ({ ...n, [b]: e.target.value }))}
                onBlur={() => void gantiNama(b)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void gantiNama(b) } }} />
            </div>
          ) : bangunan.length > 1 && <h3 className="text-sm font-semibold">{b}</h3>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SISI_EKSTERIOR.map(([sisi, label]) => {
              const f = semua.find((x) => x.id === pasang.find((p) => p.bangunan === b && p.sisi === sisi)?.foto_id)
              const src = f ? url?.get(f.path_thumb) : undefined
              return (
                <figure key={sisi} className="space-y-1" style={{ margin: 0 }}>
                  {f && src ? <img src={src} alt={`${b} · ${label} · ${labelFoto(f)}`} className="aspect-[4/3] w-full rounded object-cover" />
                    : <div className="aspect-[4/3] w-full rounded flex items-center justify-center text-xs" style={{ background: 'var(--bg-hover)', color: 'var(--text-secondary)' }}>{f ? 'Memuat…' : 'Belum dipilih'}</div>}
                  <figcaption className="text-sm font-medium">{label}</figcaption>
                  {boleh && (
                    <div className="flex gap-1">
                      <button type="button" className="btn btn-sm" aria-label={`${f ? 'Ganti' : 'Pilih'} foto ${label.toLowerCase()} ${b}`} onClick={() => setPilih({ bangunan: b, sisi, label })}>
                        {f ? 'Ganti' : 'Pilih'}
                      </button>
                      {f && <button type="button" className="btn btn-sm btn-ghost" aria-label={`Lepas foto ${label.toLowerCase()} ${b}`} onClick={() => void atur(b, sisi, null)}>Lepas</button>}
                    </div>
                  )}
                </figure>
              )
            })}
          </div>
        </div>
      ))}
      {galat && <p className="field-error" role="alert">{galat}</p>}
      {pilih && (
        <Dialog judul={`Pilih foto ${pilih.label.toLowerCase()} · ${pilih.bangunan}`} onTutup={() => setPilih(null)}>
          {calon.length === 0 ? <p className="text-sm">Belum ada foto di galeri proyek.</p> : (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {calon.map((f) => {
                const src = url?.get(f.path_thumb)
                return (
                  <li key={f.id}>
                    <button type="button" className="block w-full text-left" aria-label={`Pakai foto ${labelFoto(f)}`} onClick={() => void atur(pilih.bangunan, pilih.sisi, f.id)}>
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
  const q = useBerkas(proyekId)
  const anggota = useAnggotaKantor().data ?? []
  const [folder, setFolder] = useState<FolderBerkas | 'semua'>('semua')
  const [cari, setCari] = useState('')
  const [dialog, setDialog] = useState<File[] | null>(null)
  const [seret, setSeret] = useState<string | null>(null)
  const [sorotFolder, setSorotFolder] = useState<FolderBerkas | null>(null)
  const [proses, setProses] = useState<string | null>(null)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string }[]>([])
  const semua = q.data ?? []
  const tampil = useMemo(() => {
    const k = cari.trim().toLowerCase()
    return semua.filter((b) => (folder === 'semua' || b.folder === folder) && (!k || `${b.nama} ${b.keterangan}`.toLowerCase().includes(k)))
  }, [semua, folder, cari])
  const segarkan = () => qc.invalidateQueries({ queryKey: ['berkas-proyek', proyekId] })

  async function unggah(xs: { file: File; folder: FolderBerkas }[]) {
    const hasil: { ok: boolean; teks: string }[] = []
    let n = 0
    for (const { file: f, folder: fd } of xs) {
      n++
      setProses(`Mengunggah ${n}/${xs.length}…`)
      try { await unggahBerkas(proyekId, f, fd); hasil.push({ ok: true, teks: `${f.name} terunggah ke ${FOLDER_BERKAS[fd]}.` }) }
      catch (e) { hasil.push({ ok: false, teks: e instanceof Error ? e.message : `${f.name} gagal diunggah.` }) }
    }
    setProses(null)
    setPesan(hasil)
    setDialog(null)
    await segarkan()
  }
  const bolehUbah = (b: BerkasProyek) => tl || b.dibuat_oleh === pengguna?.id
  async function pindah(ids: string[], fd: FolderBerkas) {
    const xs = semua.filter((b) => ids.includes(b.id) && bolehUbah(b) && b.folder !== fd)
    if (!xs.length) return
    const h = await satuPerSatu(xs, (b) => ubahBerkas(b.id, { folder: fd }))
    await segarkan()
    setPesan([h.gagal.length ? { ok: false, teks: xs.length === 1 ? h.gagal[0].pesan : ringkasHasil(h, 'berkas', 'dipindah') }
      : { ok: true, teks: `${xs.length === 1 ? xs[0].nama : `${xs.length} berkas`} dipindah ke ${FOLDER_BERKAS[fd]}.` }])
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
  /** Beberapa berkas: diambil dulu satu per satu, karena membuka beberapa tautan unduhan sekaligus saling membatalkan. */
  async function unduhBanyak(xs: BerkasProyek[]) {
    const h = await satuPerSatu(xs, async (b) => {
      setProses(`Mengunduh ${xs.indexOf(b) + 1}/${xs.length}…`)
      const r = await fetch(await urlUnduh(b))
      if (!r.ok) throw new Error('Gagal mengunduh')
      const url = URL.createObjectURL(await r.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = b.nama
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    })
    setProses(null)
    setPesan([{ ok: !h.gagal.length, teks: ringkasHasil(h, 'berkas', 'terunduh') }])
  }
  async function hapus(xs: BerkasProyek[]) {
    const bisa = xs.filter(bolehUbah)
    const lewat = xs.length - bisa.length
    if (!await tanya(xs.length === 1 ? `Hapus ${xs[0].nama}? Berkas tidak bisa dikembalikan.`
      : `Hapus ${bisa.length} berkas? Berkas tidak bisa dikembalikan.${lewat ? ` ${lewat} berkas lain dilewati karena diunggah orang lain.` : ''}`)) return
    const h = await satuPerSatu(bisa, hapusBerkasProyek)
    if (h.gagal.length) setPesan([{ ok: false, teks: xs.length === 1 ? h.gagal[0].pesan : ringkasHasil(h, 'berkas') }])
    else if (xs.length > 1) setPesan([{ ok: true, teks: `${bisa.length} berkas dihapus.` }])
    await segarkan()
  }
  const per = new Map(tampil.map((b) => [b.id, b]))
  const keFolder = (xs: BerkasProyek[]) => (Object.keys(FOLDER_BERKAS) as FolderBerkas[]).filter((k) => xs.some((b) => b.folder !== k)).map((k) => ({ label: FOLDER_BERKAS[k], jalankan: () => void pindah(xs.map((b) => b.id), k) }))
  const namaPengunggah = (b: BerkasProyek) => anggota.find((a) => a.id === b.dibuat_oleh)?.nama ?? 'Anggota'
  const pilihan = usePilihBaris({
    urut: tampil.map((b) => b.id), sebutan: 'berkas', label: (id) => per.get(id)!.nama,
    aksi: (id) => {
      const b = per.get(id)!
      return aksiAda({ label: 'Unduh', jalankan: () => void unduh(b) }, bolehUbah(b) && { label: 'Pindah kategori', anak: keFolder([b]) }, bolehUbah(b) && { label: 'Hapus', bahaya: true, jalankan: () => void hapus([b]) })
    },
    aksiBanyak: (ids) => {
      const xs = ids.map((id) => per.get(id)!)
      const milik = xs.filter(bolehUbah)
      const mati = !milik.length && 'Hanya pengunggah atau Team Leader'
      return [{ label: 'Unduh', mati: proses, jalankan: () => void unduhBanyak(xs) }, { label: 'Pindah kategori', mati, anak: mati ? [] : keFolder(milik) }, { label: 'Hapus', bahaya: true, mati, jalankan: () => void hapus(xs) }]
    },
    salin: { kepala: ['Nama berkas', 'Kategori', 'Ukuran', 'Diunggah oleh', 'Tanggal'], baris: (id) => { const b = per.get(id)!; return [b.nama, FOLDER_BERKAS[b.folder], formatUkuran(b.ukuran_byte), namaPengunggah(b), formatTanggal(tanggalLokal(b.dibuat_pada))] } },
  })

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Dokumen proyek</h1>
        <Link to={`/proyek/${proyekId}/galeri`} className="btn btn-sm btn-ghost">Galeri foto</Link>
      </div>

      <FotoEksterior proyekId={proyekId} boleh={bisa({ teamLeader: tl, jabatan }, 'unggah_foto')} />

      <section className="card space-y-3" aria-label="Berkas proyek"
        onDragOver={(e) => { if (!seret && e.dataTransfer?.types?.includes('Files')) e.preventDefault() }}
        onDrop={(e) => { const f = Array.from(e.dataTransfer?.files ?? []); if (!seret && f.length) { e.preventDefault(); setDialog(f) } }}>
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="font-semibold mr-auto">Berkas proyek</h2>
          {proses && <span className="text-sm" role="status">{proses}</span>}
          <button type="button" className="btn btn-primary" disabled={!!proses} onClick={() => setDialog([])}>Unggah berkas</button>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Kontrak, SK, gambar kerja, dokumen administrasi, laporan, atau foto lain. Maksimal 20 MB per berkas; semua anggota proyek bisa melihat. Seret berkas dari komputer ke kartu ini untuk mengunggah; seret berkas di daftar ke kategori untuk memindahkannya.</p>
        {pesan.length > 0 && (
          <ul className="space-y-1" aria-live="polite">
            {pesan.map((p, i) => <li key={i} className={p.ok ? 'text-sm' : 'field-error'}>{p.teks}</li>)}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {(['semua', ...Object.keys(FOLDER_BERKAS)] as (FolderBerkas | 'semua')[]).map((f) => {
            const n = f === 'semua' ? semua.length : semua.filter((b) => b.folder === f).length
            return (
              <button key={f} type="button" className={`btn btn-sm ${folder === f ? '' : 'btn-ghost'}`} aria-pressed={folder === f} onClick={() => setFolder(f)}
                style={sorotFolder === f ? { outline: '2px solid var(--accent-primary)' } : undefined}
                onDragOver={(e) => { if (seret && f !== 'semua') { e.preventDefault(); setSorotFolder(f) } }}
                onDragLeave={() => setSorotFolder(null)}
                onDrop={(e) => { if (!seret || f === 'semua') return; e.preventDefault(); e.stopPropagation(); const id = seret; setSeret(null); setSorotFolder(null); void pindah([id], f) }}>
                {f === 'semua' ? 'Semua' : FOLDER_BERKAS[f]} <span className="num">({n})</span>
              </button>
            )
          })}
          <div className="ml-auto">{pilihan.lapisan}<label className="sr-only" htmlFor="dok-cari">Cari berkas</label>
            <input id="dok-cari" className="input" type="search" placeholder="Cari berkas" value={cari} onChange={(e) => setCari(e.target.value)} /></div>
        </div>
        {q.isLoading ? <div className="h-24 animate-pulse rounded" style={{ background: 'var(--bg-hover)' }} aria-label="Memuat berkas" />
          : q.isError ? <GalatMuat teks="Daftar berkas tidak bisa dimuat." />
          : (
            <>
            {tampil.length > 0 && <div className="flex justify-end">{pilihan.tombol(true)}</div>}
            <ul className="divide-y" aria-label="Daftar berkas" style={{ borderColor: 'var(--border-subtle)' }}>
              {tampil.map((b) => (
                <li key={b.id} {...pilihan.baris(b.id, 'flex flex-wrap items-center gap-2 py-2')} draggable={bolehUbah(b) ? true : undefined}
                  style={bolehUbah(b) ? { cursor: 'grab' } : undefined}
                  onDragStart={(e) => { if (!bolehUbah(b)) return; setSeret(b.id); try { e.dataTransfer.setData('text/plain', b.nama); e.dataTransfer.effectAllowed = 'move' } catch { /* abaikan */ } }}
                  onDragEnd={() => { setSeret(null); setSorotFolder(null) }}>
                  {pilihan.centangan(b.id)}
                  <div className="mr-auto min-w-0">
                    <p className="truncate text-sm font-medium">{b.nama}</p>
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <span className="badge">{FOLDER_BERKAS[b.folder]}</span> <span className="num">{formatUkuran(b.ukuran_byte)}</span> · {namaPengunggah(b)} · {formatTanggal(tanggalLokal(b.dibuat_pada))}
                    </p>
                  </div>
                  {bolehUbah(b) && (
                    <select className="input" aria-label={`Kategori ${b.nama}`} value={b.folder} onChange={(e) => void pindah([b.id], e.target.value as FolderBerkas)}>
                      {(Object.keys(FOLDER_BERKAS) as FolderBerkas[]).map((f) => <option key={f} value={f}>{FOLDER_BERKAS[f]}</option>)}
                    </select>
                  )}
                  <button type="button" className="btn btn-sm" aria-label={`Unduh ${b.nama}`} onClick={() => void unduh(b)}>Unduh</button>
                  {bolehUbah(b) && (
                    <button type="button" className="btn btn-sm btn-ghost" aria-label={`Hapus ${b.nama}`} onClick={() => void hapus([b])}>Hapus</button>
                  )}
                </li>
              ))}
              {tampil.length === 0 && <li className="py-3 text-sm" style={{ color: 'var(--text-secondary)' }}>{semua.length ? 'Tidak ada berkas yang cocok.' : 'Belum ada berkas. Unggah dokumen proyek di sini.'}</li>}
            </ul>
            </>
          )}
      </section>
      {dialog && <DialogUnggahBerkas awal={dialog} onTutup={() => setDialog(null)} onUnggah={unggah} />}
    </section>
  )
}
