// Tab "Rekap + PPN": jumlah per ruang, PPN (selalu dihitung; tarif bisa diubah), total, dibulatkan, terbilang.
import { useState } from 'react'
import { angkaRupiah } from '../../lib/format'
import type { HasilRab } from './ahsp-core'
import { simpanPpn, type DataRab } from './api-rab'
import { rekapRab } from './rab-tabel-core'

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
    <div>
      <div className="lembar-gulir">
        <table className="tabel tabel-rupiah w-full text-sm" aria-label="Rekapitulasi RAB">
          <thead>
            <tr>
              <th scope="col" style={{ width: 56 }}>No</th>
              <th scope="col" className="kiri">Uraian</th>
              <th scope="col" style={{ width: 100 }}>Bobot</th>
              <th scope="col" className="kanan" style={{ width: 200 }}>Jumlah Harga (Rp)</th>
            </tr>
          </thead>
          <tbody>
            {r.baris.map((b) => (
              <tr key={b.nomor} aria-label={`${b.nomor} ${b.judul}`}>
                <td>{b.nomor}</td>
                <td className="kiri">{b.judul}</td>
                <td>{persenTeks(b.bobot)}%</td>
                <td className="kanan">{angkaRupiah(b.jumlah)}</td>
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
              <tr key={label} aria-label={label} className={tebal ? 'baris-total' : undefined}>
                <td />
                <th scope="row" className="kiri">{label}</th>
                <td />
                <td className="kanan">{angkaRupiah(n)}</td>
              </tr>
            ))}
          </tfoot>
        </table>
      </div>
      <div className="panel-isi space-y-3">
      <p className="text-sm">Terbilang: {r.terbilang}</p>

      <section className="grup-form space-y-2">
        <h2 className="font-semibold">Pengaturan PPN</h2>
        <p className="form-ket">Digunakan untuk: menentukan tarif PPN yang ditambahkan ke total RAB. Tidak bisa diubah selama RAB dicek atau terkunci.</p>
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
    </div>
  )
}
