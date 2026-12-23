// Peringatan nama mirip saat membuat sumber daya baru, supaya daftar harga dasar tidak berisi barang yang sama dua kali.
import type { SumberDaya } from '../../lib/db-types'
import { satuanTampil } from '../../lib/format'

export function SudahAda(p: { daftar: SumberDaya[]; label: string; onPakai?: (s: SumberDaya) => void; onTetapBaru: () => void }) {
  return (
    <div className="mt-1 space-y-1" role="group" aria-label={`Mirip ${p.label}`}>
      <p className="form-ket"><span className="belum-diisi">Sudah ada yang mirip.</span> {p.onPakai ? 'Pakai yang ini?' : 'Periksa dulu sebelum membuat yang baru.'}</p>
      <div className="flex flex-wrap gap-2">
        {p.daftar.map((s) => p.onPakai
          ? <button key={s.id} type="button" className="btn btn-sm" onClick={() => p.onPakai!(s)}>{s.nama} ({satuanTampil(s.satuan)})</button>
          : <span key={s.id} className="badge">{s.kode} {s.nama} ({satuanTampil(s.satuan)})</span>)}
        <button type="button" className="btn btn-sm btn-ghost" onClick={p.onTetapBaru}>Tetap buat baru</button>
      </div>
    </div>
  )
}
