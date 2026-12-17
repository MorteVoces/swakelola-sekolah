// Isian susunan tanda tangan dokumen (tidak ikut tercetak). Pratinjau langsung di halaman di bawahnya.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { PeranPejabat } from '../../lib/db-types'
import { LABEL_PERAN } from '../proyek/proyek-core'
import { useSimpanOtomatis } from '../../lib/useSimpanOtomatis'
import { StatusSimpanOtomatis } from '../../layout/StatusSimpan'
import { simpanTtdDokumen, tambahPenandaTangan, type DokumenTtd, type KolomTtd, type PenandaTangan } from './api-ttd'

const SUMBER: [KolomTtd['sumber'], string][] = [['perencana', 'Perencana proyek'], ['peran', 'Pejabat proyek'], ['daftar', 'Daftar penanda tangan'], ['tulis', 'Tulis manual']]
const MAKS = 6

export function PanelTtd({ proyekId, dokumen, kolom, setKolom, daftar }: {
  proyekId: string; dokumen: DokumenTtd; kolom: KolomTtd[]; setKolom: (k: KolomTtd[]) => void; daftar: PenandaTangan[]
}) {
  const qc = useQueryClient()
  const [proses, setProses] = useState(false)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const [baru, setBaru] = useState({ jabatan: '', nama: '', nip: '', instansi: '' })
  const ubah = (i: number, x: Partial<KolomTtd>) => setKolom(kolom.map((k, j) => (j === i ? { ...k, ...x } : k)))
  const otomatis = useSimpanOtomatis({
    nilai: kolom,
    valid: kolom.every((k) => k.judul.trim()),
    label: 'Susunan tanda tangan',
    pulihkan: setKolom,
    simpan: async (v) => {
      await simpanTtdDokumen(proyekId, dokumen, v)
      await qc.invalidateQueries({ queryKey: ['ttd-dokumen', proyekId, dokumen] })
    },
  })

  async function simpan() {
    const kosong = kolom.findIndex((k) => !k.judul.trim())
    if (kosong >= 0) { setPesan({ ok: false, teks: `Jabatan kolom ${kosong + 1} belum diisi.` }); return }
    setPesan(null)
    await otomatis.simpanSekarang()
  }
  async function tambah() {
    if (!baru.jabatan.trim() || !baru.nama.trim()) { setPesan({ ok: false, teks: 'Jabatan dan nama penanda tangan baru wajib diisi.' }); return }
    setProses(true); setPesan(null)
    try {
      await tambahPenandaTangan({ jabatan: baru.jabatan.trim(), nama: baru.nama.trim(), nip: baru.nip.trim(), instansi: baru.instansi.trim() })
      await qc.invalidateQueries({ queryKey: ['penanda-tangan'] })
      setBaru({ jabatan: '', nama: '', nip: '', instansi: '' })
      setPesan({ ok: true, teks: 'Penanda tangan ditambahkan ke daftar kantor.' })
    } catch (e) { setPesan({ ok: false, teks: e instanceof Error ? e.message : 'Gagal menambah' }) } finally { setProses(false) }
  }

  return (
    <div className="no-print card space-y-3 mb-4">
      <p className="text-sm font-semibold">Tanda tangan dokumen</p>
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Atur jabatan dan nama penanda tangan; pratinjau di bawah ikut berubah. Tanda tangan tetap basah di kertas.</p>
      {kolom.map((k, i) => (
        <fieldset key={i} className="grid sm:grid-cols-4 gap-2 items-end" style={{ borderTop: i ? '1px solid var(--border-subtle)' : undefined, paddingTop: i ? 8 : 0 }}>
          <legend className="sr-only">Kolom {i + 1}</legend>
          <div><label className="label" htmlFor={`ttd-p${i}`}>Pengantar kolom {i + 1}</label>
            <input id={`ttd-p${i}`} className="input" placeholder="Mengetahui," value={k.pengantar ?? ''} disabled={proses} onChange={(e) => ubah(i, { pengantar: e.target.value || undefined })} /></div>
          <div><label className="label" htmlFor={`ttd-j${i}`}>Jabatan kolom {i + 1}</label>
            <input id={`ttd-j${i}`} className="input" value={k.judul} disabled={proses} onChange={(e) => ubah(i, { judul: e.target.value })} /></div>
          <div><label className="label" htmlFor={`ttd-s${i}`}>Sumber kolom {i + 1}</label>
            <select id={`ttd-s${i}`} className="input" value={k.sumber} disabled={proses} onChange={(e) => ubah(i, { sumber: e.target.value as KolomTtd['sumber'] })}>
              {SUMBER.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select></div>
          <div className="flex gap-2 items-end">
            {k.sumber === 'peran' && (
              <div className="flex-1"><label className="label" htmlFor={`ttd-r${i}`}>Pejabat kolom {i + 1}</label>
                <select id={`ttd-r${i}`} className="input" value={k.peran ?? ''} disabled={proses} onChange={(e) => ubah(i, { peran: (e.target.value || undefined) as PeranPejabat | undefined })}>
                  <option value="">Pilih pejabat</option>
                  {(Object.keys(LABEL_PERAN) as PeranPejabat[]).map((r) => <option key={r} value={r}>{LABEL_PERAN[r]}</option>)}
                </select></div>
            )}
            {k.sumber === 'daftar' && (
              <div className="flex-1"><label className="label" htmlFor={`ttd-d${i}`}>Penanda tangan kolom {i + 1}</label>
                <select id={`ttd-d${i}`} className="input" value={k.penanda_tangan_id ?? ''} disabled={proses} onChange={(e) => ubah(i, { penanda_tangan_id: e.target.value || undefined })}>
                  <option value="">{daftar.length ? 'Pilih dari daftar' : 'Daftar masih kosong'}</option>
                  {daftar.map((p) => <option key={p.id} value={p.id}>{p.jabatan} · {p.nama}</option>)}
                </select></div>
            )}
            {k.sumber === 'tulis' && (
              <>
                <div className="flex-1"><label className="label" htmlFor={`ttd-n${i}`}>Nama kolom {i + 1}</label>
                  <input id={`ttd-n${i}`} className="input" value={k.nama ?? ''} disabled={proses} onChange={(e) => ubah(i, { nama: e.target.value })} /></div>
                <div className="w-28"><label className="label" htmlFor={`ttd-i${i}`}>NIP kolom {i + 1}</label>
                  <input id={`ttd-i${i}`} className="input num" inputMode="numeric" value={k.nip ?? ''} disabled={proses} onChange={(e) => ubah(i, { nip: e.target.value })} /></div>
              </>
            )}
            {kolom.length > 1 && (
              <button type="button" className="btn btn-ghost" aria-label={`Hapus kolom ${i + 1}`} disabled={proses} onClick={() => setKolom(kolom.filter((_, j) => j !== i))}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            )}
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={proses || kolom.length >= MAKS} onClick={() => setKolom([...kolom, { judul: '', sumber: 'tulis' }])}>Tambah kolom</button>
        <button type="button" className="btn" disabled={proses} onClick={() => void simpan()}>Simpan susunan tanda tangan</button>
        <StatusSimpanOtomatis status={otomatis.status} pesan={otomatis.pesan} />
      </div>
      <details>
        <summary className="text-sm cursor-pointer">Tambah ke daftar penanda tangan kantor</summary>
        <div className="grid sm:grid-cols-4 gap-2 mt-2 items-end">
          {(['jabatan', 'nama', 'nip', 'instansi'] as const).map((f) => (
            <div key={f}><label className="label" htmlFor={`ttd-baru-${f}`}>{f === 'nip' ? 'NIP' : f[0].toUpperCase() + f.slice(1)} penanda tangan baru</label>
              <input id={`ttd-baru-${f}`} className={f === 'nip' ? 'input num' : 'input'} inputMode={f === 'nip' ? 'numeric' : undefined} value={baru[f]} disabled={proses} onChange={(e) => setBaru({ ...baru, [f]: e.target.value })} /></div>
          ))}
        </div>
        <button type="button" className="btn mt-2" disabled={proses} onClick={tambah}>Tambah ke daftar</button>
      </details>
      {pesan && <p className={pesan.ok ? 'text-sm' : 'field-error'} role={pesan.ok ? 'status' : 'alert'}>{pesan.teks}</p>}
    </div>
  )
}
