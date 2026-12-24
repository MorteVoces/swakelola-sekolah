// Ekspor RAB lengkap (RAB, analisa, rekap, jadwal) ke Excel; data diambil saat tombol diklik.
import { useState } from 'react'
import { namaFileDokumen } from '../dokumen/nama-file'
import { ambilPengawasan } from '../pengawasan/api-pengawasan'
import { ambilProyek } from '../proyek/api'
import { daftarAhsp } from './api-pustaka'
import { ambilRab } from './api-rab'
import { tulisRabXlsx, unduhBuffer, type EksporRabTambahan } from './excel-io'

export function TombolEksporRab(p: {
  proyekId: string
  /** Jadwal dan waktu proyek; kosong = diambil saat tombol diklik. */
  jadwal?: EksporRabTambahan['jadwal']
  tanggalMulai?: string | null
  durasiHari?: number | null
  teks?: string
}) {
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  async function ekspor() {
    setProses(true)
    setGalat(null)
    try {
      const [data, ahsp, jadwal, waktu] = await Promise.all([
        ambilRab(p.proyekId), daftarAhsp(), p.jadwal ?? ambilPengawasan(p.proyekId).then((x) => x.jadwal),
        p.jadwal ? { tanggal_mulai: p.tanggalMulai ?? null, durasi_hari: p.durasiHari ?? null } : ambilProyek(p.proyekId).then((x) => x.proyek),
      ])
      const buf = await tulisRabXlsx(data, {
        kodeAhsp: new Map(ahsp.map((a) => [a.id, a.kode])), jadwal, tanggalMulai: waktu.tanggal_mulai, durasiHari: waktu.durasi_hari,
      })
      unduhBuffer(buf, namaFileDokumen('RAB', data.proyek.nama_sekolah).replace(/\.pdf$/, '.xlsx'))
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal membuat file Excel')
    } finally {
      setProses(false)
    }
  }
  return (
    <span className="inline-flex flex-col">
      <button type="button" className={p.teks ? 'btn' : 'btn btn-sm'} disabled={proses} onClick={() => void ekspor()}>{proses ? 'Menyiapkan Excel' : p.teks ?? 'Ekspor Excel RAB lengkap'}</button>
      {galat && <span className="field-error" role="alert">{galat}</span>}
    </span>
  )
}
