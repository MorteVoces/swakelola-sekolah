import { Link, useParams } from 'react-router-dom'
import { Gulir } from '../../layout/Gulir'
import { GalatMuat } from '../../layout/GalatMuat'
import type { JenisSumberDaya } from '../../lib/db-types'
import { angkaRupiah, satuanTampil } from '../../lib/format'
import { kebutuhanSumberDaya, type Kebutuhan } from './ahsp-core'
import { useRab } from './api-rab'
import { formatDes } from './desimal'
import { keBarisRab } from './rab-data'

export const JUDUL_JENIS: Record<JenisSumberDaya, string> = { bahan: 'Bahan', upah: 'Upah (HOK)', alat: 'Alat' }

export function kelompokKebutuhan(k: Kebutuhan[]) {
  return (['bahan', 'upah', 'alat'] as const)
    .map((jenis) => {
      const isi = k.filter((x) => x.jenis === jenis)
      return { jenis, isi, subtotal: isi.reduce((s, x) => s + (x.biaya ?? 0n), 0n), lengkap: isi.every((x) => x.biaya !== null) }
    })
    .filter((g) => g.isi.length > 0)
}

export function HalamanKebutuhan() {
  const { id } = useParams()
  const q = useRab(id)
  if (q.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!q.data) return <GalatMuat teks="RAB tidak bisa dimuat." />
  const grup = kelompokKebutuhan(kebutuhanSumberDaya(keBarisRab(q.data.item, q.data.komponen)))

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Kebutuhan material dan HOK</h1>
        <Link to={`/proyek/${id}/rab`} className="btn btn-sm">Kembali ke RAB</Link>
        <Link to={`/proyek/${id}/cetak/kebutuhan`} className="btn btn-sm">Cetak</Link>
      </div>
      {grup.length === 0 && <p className="card text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada pekerjaan di RAB yang memakai analisa.</p>}
      {grup.map((g) => (
        <article key={g.jenis} className="card space-y-2">
          <h2 className="font-semibold">{JUDUL_JENIS[g.jenis]}</h2>
          <Gulir label={`${JUDUL_JENIS[g.jenis]}, geser ke samping`}>
            {/* Lebar minimum: di HP tabel digeser ke samping, bukan uraian dipatah per huruf */}
            <table className="tabel tabel-rupiah w-full text-sm" style={{ minWidth: '42rem' }}>
              <thead>
                <tr>
                  <th scope="col">Kode</th><th scope="col" className="kiri">Uraian</th><th scope="col">Satuan</th>
                  <th scope="col">Kuantitas</th><th scope="col" className="kanan">Harga Dasar (Rp)</th><th scope="col" className="kanan">Jumlah Harga (Rp)</th>
                </tr>
              </thead>
              <tbody>
                {g.isi.map((x) => (
                  <tr key={x.sumber_daya_id} aria-label={`${x.kode} ${x.nama}`}>
                    <td>{x.kode}</td>
                    <td className="kiri" style={{ overflowWrap: 'anywhere' }}>
                      {x.nama}
                      {x.harga === null && <> <span className="badge warn">Harga belum ada</span></>}
                    </td>
                    <td>{satuanTampil(x.satuan)}</td>
                    <td>{formatDes(x.kuantitas)}</td>
                    <td className="kanan">{angkaRupiah(x.harga)}</td>
                    <td className="kanan">{angkaRupiah(x.biaya)}</td>
                  </tr>
                ))}
                <tr className="baris-total">
                  <td className="kiri" colSpan={5}>Subtotal {JUDUL_JENIS[g.jenis].replace(/^./, (c) => c.toLowerCase())}{!g.lengkap && ' (belum lengkap)'}</td>
                  <td className="kanan" data-testid={`subtotal-${g.jenis}`}>{angkaRupiah(g.subtotal)}</td>
                </tr>
              </tbody>
            </table>
          </Gulir>
        </article>
      ))}
    </section>
  )
}
