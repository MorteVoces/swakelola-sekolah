// Tab AHSP di halaman Pustaka: daftar analisa (O&P dan harga satuan F), rincian format A–F, tambah/ubah lewat
// jendela analisa yang sama dengan "Analisa baru" di RAB.
import { useMemo, useState } from 'react'
import type { Pustaka, SumberDaya } from '../../lib/db-types'
import { formatRupiah } from '../../lib/format'
import type { Komponen } from './ahsp-core'
import { susunAnalisa } from './analisa-core'
import { imporAhsp, type AhspLengkap } from './api-pustaka'
import { parseDes } from './desimal'
import { parseAhsp } from './excel-core'
import { JendelaAnalisa } from './JendelaAnalisa'
import { PanelImpor } from './PanelImpor'
import { TabelAnalisa } from './TabelAnalisa'

/** Daftar panjang (mis. 2.000+ AHSP SE) dipotong supaya HP tetap ringan; cari untuk mempersempit. */
const BATAS_TAMPIL = 200
const persen = (n: number) => `${n.toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`

export function komponenAhsp(a: AhspLengkap, sd: Map<string, SumberDaya>, harga: Map<string, bigint>): Komponen[] {
  return a.komponen.flatMap((k) => {
    const s = sd.get(k.sumber_daya_id)
    if (!s) return []
    return [{ sumber_daya_id: s.id, kode: s.kode, nama: s.nama, jenis: s.jenis, satuan: s.satuan, koefisien: parseDes(String(k.koefisien))!, harga: harga.get(s.id) ?? null }]
  })
}

export function TabAhsp(p: {
  pustaka: Pustaka; ahsp: AhspLengkap[]; sd: SumberDaya[]; harga: Map<string, bigint>; boleh: boolean
  daerah: string; tahun: number; segarkan: () => void
}) {
  const [cari, setCari] = useState('')
  const [buka, setBuka] = useState<string | null>(null)
  const [ubah, setUbah] = useState<AhspLengkap | 'baru' | null>(null)
  const peta = useMemo(() => new Map(p.sd.map((s) => [s.id, s])), [p.sd])
  const kodeSd = useMemo(() => new Set(p.sd.filter((s) => s.pustaka_id === p.pustaka.id).map((s) => s.kode)), [p.sd, p.pustaka.id])
  const q = cari.trim().toLowerCase()
  const tampil = p.ahsp.filter((a) => !q || a.kode.toLowerCase().includes(q) || a.uraian.toLowerCase().includes(q))

  return (
    <div className="card space-y-3">
      {p.boleh && (
        <PanelImpor label="AHSP" sheet="AHSP" parse={(rows) => parseAhsp(rows, kodeSd)} ringkasan={(d) => `${d.length} AHSP`}
          simpan={async (d) => { await imporAhsp(d, p.pustaka.id); p.segarkan() }} />
      )}
      <div className="flex flex-wrap gap-2 items-end">
        <div className="grow">
          <label className="label" htmlFor="cari-ahsp">Cari AHSP</label>
          <input id="cari-ahsp" className="input" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Kode atau uraian" />
        </div>
        {p.boleh && <button type="button" className="btn" onClick={() => setUbah('baru')}>Tambah AHSP</button>}
      </div>
      {ubah && (
        <JendelaAnalisa uraianAwal="" daerah={p.daerah} tahun={p.tahun} pustakaAcuan={null} pustakaTujuan={p.pustaka.id}
          awal={ubah === 'baru' ? undefined : ubah} kodeCustom={p.ahsp.map((a) => a.kode)} labelSimpan="Simpan AHSP"
          onTutup={() => setUbah(null)} onSimpan={(a) => { setUbah(null); setBuka(a.id); p.segarkan() }} />
      )}
      {tampil.length > BATAS_TAMPIL && (
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Menampilkan {BATAS_TAMPIL} dari {tampil.length}. Cari untuk mempersempit.</p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: 'var(--bg-table-head)' }}>
              <th className="p-2 text-left">Kode</th><th className="p-2 text-left">Uraian</th><th className="p-2">Satuan</th>
              <th className="p-2 text-right">O&amp;P</th><th className="p-2 text-right">Harga satuan</th>
            </tr>
          </thead>
          <tbody>
            {tampil.slice(0, BATAS_TAMPIL).map((a) => {
              const op = Number(a.overhead_persen ?? 0) || 0
              const r = susunAnalisa(komponenAhsp(a, peta, p.harga), op)
              const kurang = r.kelompok.flatMap((k) => k.baris.filter((b) => b.harga === null).map((b) => b.kode))
              const terbuka = buka === a.id
              return [
                <tr key={a.id} aria-label={`${a.kode} ${a.uraian}`} aria-expanded={terbuka} className="cursor-pointer" style={{ borderTop: '1px solid var(--border-subtle)' }}
                  onClick={() => setBuka(terbuka ? null : a.id)}>
                  <td className="p-2">{a.kode}</td>
                  <td className="p-2" style={{ overflowWrap: 'anywhere' }}>{a.uraian}</td>
                  <td className="p-2 text-center">{a.satuan}</td>
                  <td className="p-2 num">{persen(op)}</td>
                  <td className="p-2 num">
                    {r.hargaSatuan === null ? <span className="badge warn">Harga belum lengkap: {kurang.join(', ')}</span> : formatRupiah(Number(r.hargaSatuan))}
                  </td>
                </tr>,
                terbuka && (
                  <tr key={`${a.id}-detail`}>
                    <td colSpan={5} className="p-2 space-y-2">
                      <TabelAnalisa a={r} judul={a.kode} />
                      {p.boleh && <button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); setUbah(a) }}>Ubah AHSP</button>}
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
