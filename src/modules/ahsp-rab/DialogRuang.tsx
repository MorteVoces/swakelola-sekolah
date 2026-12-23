// Rincian satu ruang RAB: kategori pekerjaan, jumlah, dan satuannya (dipakai di rekap, dokumen, dan ekspor).
import { useState } from 'react'
import type { KategoriMenu } from '../../lib/db-types'
import { Dialog } from '../../layout/Dialog'
import type { BarisRuang } from './lembar-core'
import { PilihSatuan } from './PilihSatuan'
import { LABEL_KATEGORI } from './rab-tabel-core'

export function DialogRuang({ ruang, onSimpan, onTutup }: { ruang: BarisRuang; onSimpan: (u: Pick<BarisRuang, 'kategori' | 'jumlah' | 'satuan'>) => void; onTutup: () => void }) {
  const [kategori, setKategori] = useState<KategoriMenu>(ruang.kategori)
  const [jumlah, setJumlah] = useState(String(ruang.jumlah))
  const [satuan, setSatuan] = useState(ruang.satuan)
  const n = /^\d{1,4}$/.test(jumlah.trim()) ? Number(jumlah) : 0
  return (
    <Dialog judul={`Rincian ${ruang.nama}`} onTutup={onTutup} lebar="max-w-lg">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (n && satuan.trim()) onSimpan({ kategori, jumlah: n, satuan: satuan.trim() }) }}>
        <div>
          <label className="label" htmlFor="ru-kat">Kategori</label>
          <select id="ru-kat" className="input" value={kategori} onChange={(e) => setKategori(e.target.value as KategoriMenu)}>
            {(Object.keys(LABEL_KATEGORI) as KategoriMenu[]).map((k) => <option key={k} value={k}>{LABEL_KATEGORI[k]}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="ru-jml">Jumlah</label>
            <input id="ru-jml" className="input num" inputMode="numeric" value={jumlah} aria-invalid={!n} onChange={(e) => setJumlah(e.target.value)} />
            {!n && <p className="field-error">Isi angka bulat, minimal 1</p>}
          </div>
          <div><label className="label" htmlFor="ru-sat">Satuan</label><PilihSatuan id="ru-sat" jenis="menu" value={satuan} onChange={setSatuan} /></div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onTutup}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={!n || !satuan.trim()}>Simpan</button>
        </div>
      </form>
    </Dialog>
  )
}
