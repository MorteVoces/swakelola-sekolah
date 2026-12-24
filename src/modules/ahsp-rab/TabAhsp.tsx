// Tab Analisa di halaman Analisa: daftar analisa (O&P dan harga satuan F), rincian format A–F, tambah/ubah lewat
// jendela analisa yang sama dengan "Analisa baru" di RAB.
import { useMemo, useState } from 'react'
import { aksiAda } from '../../layout/MenuAksi'
import { usePilihBaris } from '../../layout/PilihBaris'
import type { Pustaka, SumberDaya } from '../../lib/db-types'
import { angkaRupiah, satuanTampil } from '../../lib/format'
import type { Komponen } from './ahsp-core'
import { susunAnalisa } from './analisa-core'
import { imporAhsp, type AhspLengkap } from './api-pustaka'
import { desDb } from './desimal'
import { parseAhsp } from './excel-core'
import { JendelaAnalisa } from './JendelaAnalisa'
import { PanelImpor } from './PanelImpor'
import { TabelAnalisa } from './TabelAnalisa'
import { tkdnDb } from './tkdn-core'

/** Daftar panjang (mis. 2.000+ analisa SE) dipotong supaya HP tetap ringan; cari untuk mempersempit. */
const BATAS_TAMPIL = 200
const persen = (n: number) => `${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`

export function komponenAhsp(a: AhspLengkap, sd: Map<string, SumberDaya>, harga: Map<string, bigint>): Komponen[] {
  return a.komponen.flatMap((k) => {
    const s = sd.get(k.sumber_daya_id)
    if (!s) return []
    return [{ sumber_daya_id: s.id, kode: s.kode, nama: s.nama, jenis: s.jenis, satuan: s.satuan, koefisien: desDb(k.koefisien) ?? 0n, harga: harga.get(s.id) ?? null, tkdn: tkdnDb(s.tkdn_persen) }]
  })
}

export function TabAhsp(p: {
  pustaka: Pustaka; ahsp: AhspLengkap[]; sd: SumberDaya[]; harga: Map<string, bigint>; boleh: boolean
  daerah: string; tahun: number; tkdn?: boolean; segarkan: () => void
}) {
  const [cari, setCari] = useState('')
  const [buka, setBuka] = useState<string | null>(null)
  const [ubah, setUbah] = useState<AhspLengkap | 'baru' | null>(null)
  const peta = useMemo(() => new Map(p.sd.map((s) => [s.id, s])), [p.sd])
  const kodeSd = useMemo(() => new Set(p.sd.filter((s) => s.pustaka_id === p.pustaka.id).map((s) => s.kode)), [p.sd, p.pustaka.id])
  const q = cari.trim().toLowerCase()
  const tampil = p.ahsp.filter((a) => !q || a.kode.toLowerCase().includes(q) || a.uraian.toLowerCase().includes(q))
  const per = useMemo(() => new Map(p.ahsp.map((a) => [a.id, a])), [p.ahsp])
  const pilihan = usePilihBaris({
    urut: tampil.slice(0, BATAS_TAMPIL).map((a) => a.id), sebutan: 'analisa', label: (id) => `${per.get(id)?.kode} ${per.get(id)?.uraian}`,
    aksi: (id) => aksiAda({ label: buka === id ? 'Tutup rincian' : 'Lihat rincian', jalankan: () => setBuka(buka === id ? null : id) },
      p.boleh && { label: 'Ubah analisa', jalankan: () => setUbah(per.get(id)!) }),
    salin: {
      kepala: ['Kode', 'Uraian', 'Satuan', 'Overhead dan keuntungan (%)', 'Harga Satuan (Rp)'],
      baris: (id) => { const a = per.get(id)!; const op = Number(a.overhead_persen ?? 0) || 0; return [a.kode, a.uraian, satuanTampil(a.satuan), op, susunAnalisa(komponenAhsp(a, peta, p.harga), op).hargaSatuan] },
    },
  })

  return (
    <div className="card space-y-3">
      {p.boleh && (
        <PanelImpor label="analisa" sheet="AHSP" acuan={() => ({ kode: p.sd.filter((s) => s.pustaka_id === p.pustaka.id).map((s) => ({ kode: s.kode, uraian: s.nama, satuan: s.satuan })) })}
          parse={(rows) => parseAhsp(rows, kodeSd)} ringkasan={(d) => `${d.length} analisa`}
          simpan={async (d) => { await imporAhsp(d, p.pustaka.id); p.segarkan() }} />
      )}
      <div className="flex flex-wrap gap-2 items-end">
        <div className="grow">
          <label className="label" htmlFor="cari-ahsp">Cari analisa</label>
          <input id="cari-ahsp" className="input" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Kode atau uraian" />
        </div>
        {pilihan.tombol()}
        {p.boleh && <button type="button" className="btn" onClick={() => setUbah('baru')}>Tambah analisa</button>}
      </div>
      {ubah && (
        <JendelaAnalisa uraianAwal="" daerah={p.daerah} tahun={p.tahun} pustakaAcuan={null} pustakaTujuan={p.pustaka.id}
          awal={ubah === 'baru' ? undefined : ubah} kodeCustom={p.ahsp.map((a) => a.kode)} labelSimpan="Simpan analisa"
          onTutup={() => setUbah(null)} onSimpan={(a) => { setUbah(null); setBuka(a.id); p.segarkan() }} />
      )}
      {tampil.length > BATAS_TAMPIL && (
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Menampilkan {BATAS_TAMPIL} dari {tampil.length}. Cari untuk mempersempit.</p>
      )}
      {pilihan.lapisan}
      <div className="overflow-x-auto">
        <table className="tabel tabel-rupiah w-full text-sm" aria-label="Daftar analisa">
          <thead>
            <tr>
              {pilihan.kepala}<th scope="col">Kode</th><th scope="col" className="kiri">Uraian</th><th scope="col">Satuan</th>
              <th scope="col">Overhead dan keuntungan</th><th scope="col">Harga Satuan (Rp)</th>
            </tr>
          </thead>
          <tbody>
            {tampil.slice(0, BATAS_TAMPIL).map((a) => {
              const op = Number(a.overhead_persen ?? 0) || 0
              const r = susunAnalisa(komponenAhsp(a, peta, p.harga), op)
              const kurang = r.kelompok.flatMap((k) => k.baris.filter((b) => b.harga === null).map((b) => b.kode))
              const terbuka = buka === a.id
              return [
                <tr key={a.id} aria-label={`${a.kode} ${a.uraian}`} aria-expanded={terbuka} {...pilihan.baris(a.id, 'cursor-pointer')}
                  onClick={() => setBuka(terbuka ? null : a.id)}>
                  {pilihan.kotak(a.id)}<td>{a.kode}</td>
                  <td className="kiri" style={{ overflowWrap: 'anywhere' }}>{a.uraian}</td>
                  <td>{satuanTampil(a.satuan)}</td>
                  <td>{persen(op)}</td>
                  <td>
                    {r.hargaSatuan === null ? <span className="badge warn">Harga belum lengkap: {kurang.join(', ')}</span> : angkaRupiah(r.hargaSatuan)}
                  </td>
                </tr>,
                terbuka && (
                  <tr key={`${a.id}-detail`}>
                    <td colSpan={5 + pilihan.kolom} className="kiri space-y-2">
                      <TabelAnalisa a={r} judul={a.kode} tkdn={p.tkdn} />
                      {p.boleh && <button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); setUbah(a) }}>Ubah analisa</button>}
                    </td>
                  </tr>
                ),
              ]
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
