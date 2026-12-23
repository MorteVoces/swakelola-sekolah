// Tab "Rekap + PPN": jumlah per menu, PPN (selalu dihitung; tarif bisa diubah), total, dibulatkan, terbilang.
import { useState } from 'react'
import type { HasilRab } from './ahsp-core'
import { simpanPpn, type DataRab } from './api-rab'
import { rekapRab } from './rab-tabel-core'

const rp = (n: bigint) => Number(n).toLocaleString('id-ID')
const persenTeks = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 })
/** "11", "11,5", "12.25" → "11" / "11.5" / "12.25"; null bila bukan angka 0–100 (maks 2 desimal). */
function bacaTarif(t: string): string | null {
  const s = t.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null
  const n = Number(s)
  return n >= 0 && n <= 100 ? String(n) : null
}

export function TabRekap(p: { data: DataRab; hasil: HasilRab; bolehUbah: boolean; jalankan: (f: () => Promise<void>) => Promise<boolean> }) {
  const atur = p.data.pengaturan
  const aktif = !!atur?.ppn_aktif
  const persen = Number(atur?.ppn_persen ?? 11)
  const [tarif, setTarif] = useState(persenTeks(persen))
  const [galat, setGalat] = useState<string | null>(null)
  const r = rekapRab(p.data.menu, p.hasil, { aktif, persen })
  const id = p.data.proyek.id

  const simpanTarif = () => {
    const t = bacaTarif(tarif)
    if (t === null) { setGalat('Tarif harus angka 0 sampai 100'); return }
    setGalat(null)
    // Menyimpan tarif sekaligus memastikan PPN dihitung (RAB lama yang PPN-nya mati ikut menyala).
    if (Number(t) !== persen || !aktif) void p.jalankan(() => simpanPpn(id, true, t))
  }

  return (
    <div className="space-y-3">
      <div className="card p-0 overflow-x-auto">
        <table className="tabel-rab w-full text-sm" aria-label="Rekapitulasi RAB">
          <thead>
            <tr style={{ background: 'var(--bg-table-head)' }}>
              <th scope="col" className="p-2 text-left" style={{ width: '8%' }}>No</th>
              <th scope="col" className="p-2 text-left">Uraian</th>
              <th scope="col" className="p-2 text-right" style={{ width: '22%' }}>Jumlah (Rp)</th>
              <th scope="col" className="p-2 text-right" style={{ width: '12%' }}>Bobot</th>
            </tr>
          </thead>
          <tbody>
            {r.baris.map((b) => (
              <tr key={b.nomor} aria-label={`${b.nomor} ${b.judul}`}>
                <td className="p-2 font-semibold">{b.nomor}</td>
                <td className="p-2">{b.judul}</td>
                <td className="p-2 num">{rp(b.jumlah)}</td>
                <td className="p-2 num">{persenTeks(b.bobot)}%</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {([
              ['Jumlah', r.jumlah, false],
              [aktif ? `PPN ${persenTeks(persen)}%` : 'PPN (tidak dihitung)', r.ppn, false],
              ['Total', r.total, true],
              ['Dibulatkan', r.dibulatkan, true],
            ] as const).map(([label, n, tebal]) => (
              <tr key={label} aria-label={label} style={{ background: tebal ? 'var(--bg-table-group)' : undefined }}>
                <td />
                <th scope="row" className={`p-2 text-left${tebal ? ' font-semibold' : ' font-normal'}`}>{label}</th>
                <td className={`p-2 num${tebal ? ' font-semibold' : ''}`}>{rp(n)}</td>
                <td />
              </tr>
            ))}
          </tfoot>
        </table>
      </div>
      <p className="text-sm">Terbilang: {r.terbilang}</p>

      <section className="grup-form space-y-2">
        <h2 className="font-semibold">Pengaturan PPN</h2>
        <p className="form-ket">Digunakan untuk: menentukan tarif PPN yang ditambahkan ke total RAB. Terkunci setelah RAB dikunci pengawas.</p>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="label" htmlFor="rk-tarif">Tarif PPN (%)</label>
            <input id="rk-tarif" className="input num w-24" inputMode="decimal" value={tarif} disabled={!p.bolehUbah} aria-invalid={!!galat}
              onChange={(e) => setTarif(e.target.value)} onBlur={simpanTarif}
              onKeyDown={(e) => { if (e.key === 'Enter') simpanTarif() }} />
          </div>
        </div>
        {galat && <p className="field-error">{galat}</p>}
      </section>
    </div>
  )
}
