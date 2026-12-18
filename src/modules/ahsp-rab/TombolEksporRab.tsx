// Ekspor RAB lengkap (RAB, analisa, rekap, jadwal) ke Excel; data diambil saat tombol diklik.
import { useState } from 'react'
import { namaFileDokumen } from '../dokumen/nama-file'
import { daftarAhsp } from './api-pustaka'
import { ambilRab } from './api-rab'
import { tulisRabXlsx, unduhBuffer, type EksporRabTambahan } from './excel-io'

export function TombolEksporRab(p: {
  proyekId: string
  jadwal: EksporRabTambahan['jadwal']
  tanggalMulai: string | null
  durasiHari: number | null
}) {
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  async function ekspor() {
    setProses(true)
    setGalat(null)
    try {
      const [data, ahsp] = await Promise.all([ambilRab(p.proyekId), daftarAhsp()])
      const buf = await tulisRabXlsx(data, {
        kodeAhsp: new Map(ahsp.map((a) => [a.id, a.kode])), jadwal: p.jadwal ?? [], tanggalMulai: p.tanggalMulai, durasiHari: p.durasiHari,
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
      <button type="button" className="btn btn-sm" disabled={proses} onClick={() => void ekspor()}>{proses ? 'Menyiapkan Excel…' : 'Ekspor Excel RAB lengkap'}</button>
      {galat && <span className="field-error" role="alert">{galat}</span>}
    </span>
  )
}
