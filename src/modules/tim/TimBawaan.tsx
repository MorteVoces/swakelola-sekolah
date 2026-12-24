// Pengawas dan admin yang otomatis ditugaskan di proyek baru. Orangnya diseret ke kotaknya, diketuk, atau dipilih dari daftar.
import { useState, type DragEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSesi } from '../../auth/useSesi'
import { useToast } from '../../layout/Toast'
import type { Pengguna } from '../../lib/db-types'
import { LABEL_JABATAN } from './akses-core'
import { setTimBawaan, useTimBawaan, type JabatanBawaan } from './api'
import type { Pegangan } from './petugas-core'

export const JABATAN_BAWAAN: JabatanBawaan[] = ['pengawas', 'admin']

export function TimBawaan({ orang, pilihan, seret, onSeret }: { orang: Pengguna[]; pilihan: string | null; seret: Pegangan | null; onSeret: (p: Pegangan | null) => void }) {
  const { pengguna } = useSesi()
  const q = useTimBawaan()
  const qc = useQueryClient()
  const { tampilkan } = useToast()
  const [atas, setAtas] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  if (!q.data || !pengguna) return null
  const kandidat = orang.filter((o) => o.aktif && !o.team_leader)
  async function atur(j: JabatanBawaan, id: string | null, urungkan = true) {
    const lama = q.data?.[j] ?? null
    if (id === lama && urungkan) return
    setProses(true)
    try {
      await setTimBawaan(pengguna!.kantor_id, j, id)
      const nama = orang.find((o) => o.id === id)?.nama
      tampilkan({ teks: nama ? `${nama} jadi ${LABEL_JABATAN[j].toLowerCase()} bawaan proyek baru` : `${LABEL_JABATAN[j]} bawaan dikosongkan`, durasi: 6000, ...(urungkan ? { aksi: { label: 'Urungkan', jalankan: () => void atur(j, lama, false) } } : {}) })
    } catch (e) { tampilkan({ teks: `Tidak tersimpan: ${e instanceof Error ? e.message : 'coba lagi'}`, durasi: 8000 }) }
    finally { setProses(false); await qc.invalidateQueries({ queryKey: ['tim-bawaan'] }) }
  }
  const dipegang = seret?.id ?? pilihan
  const boleh = kandidat.some((o) => o.id === dipegang)
  return (
    <section className="card panel" aria-label="Tim bawaan proyek baru">
      <div className="panel-kepala"><h2 className="font-semibold">Tim bawaan proyek baru</h2></div>
      <div className="p-3 space-y-2">
        <p className="form-ket">Otomatis bertugas di setiap proyek baru. Sekolah yang sudah ada tidak berubah.</p>
        <div className="grid gap-3 sm:grid-cols-2">{JABATAN_BAWAAN.map((j) => {
          const id = q.data[j] ?? ''
          const o = orang.find((x) => x.id === id)
          const siap = boleh && dipegang !== id
          return (
            <div key={j} className={`kotak-tugas kotak-bawaan${siap ? ' is-siap' : ''}${siap && atas === j ? ' is-atas' : ''}`}
              onDragOver={(e: DragEvent) => { if (!seret || !siap) return; e.preventDefault(); if (atas !== j) setAtas(j) }}
              onDragLeave={(e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAtas(null) }}
              onDrop={(e: DragEvent) => { if (!seret || !siap) return; e.preventDefault(); setAtas(null); onSeret(null); void atur(j, seret.id) }}>
              <label className="label" htmlFor={`bawaan-${j}`}>{LABEL_JABATAN[j]} bawaan</label>
              <select id={`bawaan-${j}`} className="input" value={id} disabled={proses} onChange={(e) => void atur(j, e.target.value || null)}>
                <option value="">Kosong, diisi nanti</option>
                {o && !kandidat.includes(o) && <option value={o.id}>{o.nama}</option>}
                {kandidat.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
              </select>
              {o && !kandidat.includes(o) && <p className="field-error">{o.nama} {o.aktif ? 'sekarang Team Leader' : 'nonaktif'}, jadi tidak ikut ditugaskan. Pilih orang lain.</p>}
              {!seret && siap && <button type="button" className="btn btn-sm" disabled={proses} aria-label={`Jadikan ${orang.find((x) => x.id === dipegang)?.nama} ${LABEL_JABATAN[j].toLowerCase()} bawaan`} onClick={() => void atur(j, dipegang!)}>Taruh di sini</button>}
            </div>
          )
        })}</div>
      </div>
    </section>
  )
}

/** Keterangan di form proyek baru: siapa yang otomatis bertugas. */
export function InfoTimBawaan({ orang }: { orang: Pengguna[] }) {
  const q = useTimBawaan()
  if (!q.data) return null
  const nama = (j: JabatanBawaan) => orang.find((o) => o.id === q.data[j] && o.aktif && !o.team_leader)?.nama
  return (
    <p className="form-ket" role="note">
      {JABATAN_BAWAAN.some(nama)
        ? `Otomatis bertugas di proyek ini: ${JABATAN_BAWAAN.map((j) => `${LABEL_JABATAN[j].toLowerCase()} ${nama(j) ?? 'belum ada'}`).join(', ')}. Team Leader bisa menggantinya.`
        : 'Pengawas dan admin proyek ini akan ditugaskan oleh Team Leader.'}
    </p>
  )
}
