// Isian kolom Perhitungan satu item: beberapa baris rumus yang dijumlahkan, tiap baris bisa dijadikan hitungan besi
// (panjang total dalam meter × koefisien kg/m, dipilih dari daftar atau diketik sendiri).
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { bacaAngka } from '../../lib/angka-ketik'
import { BARIS_KOSONG, hitungBaris, KOEFISIEN_BESI, namaBerikut, type BarisHitung } from './backup-core'

const fmt = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 })
const teksKoef = (n: number) => String(n).replace('.', ',')

export function IsianPerhitungan({ uraian, satuan, baris, disabled, onUbah }: {
  uraian: string
  satuan: string
  baris: BarisHitung[]
  disabled: boolean
  onUbah: (baris: BarisHitung[]) => void
}) {
  // Baris yang baru ditambah langsung siap diketik.
  const [barisBaru, setBarisBaru] = useState<number | null>(null)
  const isi = baris.length ? baris : [BARIS_KOSONG]
  const ubah = (n: number, x: Partial<BarisHitung>) => onUbah(isi.map((b, j) => (j === n ? { ...b, ...x } : b)))
  const bukanKg = !!satuan.trim() && satuan.trim().toLowerCase() !== 'kg'

  return (
    <div className="space-y-2">
      {isi.map((b, n) => {
        const h = hitungBaris(b)
        const nama = n === 0 ? uraian : `${n + 1} ${uraian}`
        const besi = b.koef !== null
        const koef = bacaAngka(b.koef ?? '').nilai
        const pilihan = KOEFISIEN_BESI.find((x) => x.koef === koef)
        return (
          <div key={n} role="group" aria-label={`Baris ${n + 1} perhitungan ${uraian}`}>
            <div className="flex items-center gap-1.5">
              <input aria-label={`Nama baris ${nama}`} className="input shrink-0" style={{ width: '4.25rem' }} placeholder="Nama" title={b.nama || 'Nama baris'} maxLength={40}
                value={b.nama} disabled={disabled} onChange={(e) => ubah(n, { nama: e.target.value })} />
              <input aria-label={`Perhitungan ${nama}`} className={`input num text-left min-w-0 flex-1${h.galatRumus ? ' input-error' : ''}`} inputMode="decimal"
                placeholder={besi ? 'Panjang (m), contoh: 12 × 4,5' : 'Contoh: 6,97 × 8,12'} value={b.rumus} aria-invalid={!!h.galatRumus || undefined}
                autoFocus={barisBaru === n} disabled={disabled} onChange={(e) => ubah(n, { rumus: e.target.value })} />
              <button type="button" className={`seg-btn${besi ? ' is-active' : ''}`} aria-pressed={besi} aria-label={`Hitungan besi ${nama}`} title="Kalikan dengan koefisien besi (kg/m)"
                disabled={disabled} onClick={() => ubah(n, { koef: besi ? null : '' })}>Besi</button>
              {n === 0 ? (
                <button type="button" className="btn btn-sm btn-icon" aria-label={`Tambah baris perhitungan ${uraian}`} title="Tambah baris perhitungan" disabled={disabled}
                  onClick={() => { setBarisBaru(isi.length); onUbah([...isi, { ...BARIS_KOSONG, nama: namaBerikut(isi) }]) }}><Plus size={14} strokeWidth={1.75} aria-hidden="true" /></button>
              ) : (
                <button type="button" className="btn btn-sm btn-icon btn-ghost btn-danger" aria-label={`Hapus baris perhitungan ${nama}`} title="Hapus baris" disabled={disabled}
                  onClick={() => { setBarisBaru(null); onUbah(isi.filter((_, j) => j !== n)) }}><Trash2 size={14} strokeWidth={1.75} aria-hidden="true" /></button>
              )}
            </div>
            {h.galatRumus && <p className="field-error">{h.galatRumus}</p>}
            {besi && (
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <select aria-label={`Pilih besi ${nama}`} className="input" style={{ width: '11.5rem' }} disabled={disabled}
                  value={pilihan ? String(pilihan.koef) : ''} onChange={(e) => ubah(n, { koef: e.target.value ? teksKoef(Number(e.target.value)) : '' })}>
                  <option value="">{b.koef!.trim() ? 'Isi manual' : 'Pilih besi'}</option>
                  {KOEFISIEN_BESI.map((x) => <option key={x.nama} value={x.koef}>{x.nama} mm ({teksKoef(x.koef)})</option>)}
                </select>
                <input aria-label={`Koefisien besi ${nama}`} className={`input num${h.galatKoef ? ' input-error' : ''}`} style={{ width: '5.5rem' }} inputMode="decimal"
                  placeholder="Koefisien" value={b.koef!} aria-invalid={!!h.galatKoef || undefined} disabled={disabled} onChange={(e) => ubah(n, { koef: e.target.value })} />
                <span className="form-ket num">kg/m{h.nilai !== null && ` = ${fmt(h.nilai)} kg`}</span>
              </div>
            )}
            {h.galatKoef && <p className="field-error">{h.galatKoef}</p>}
            {h.nilai !== null && !besi && isi.length > 1 && <p className="form-ket num text-left mt-1">= {fmt(h.nilai)}</p>}
            {besi && bukanKg && <p className="form-ket mt-1">Hasil hitungan besi dalam kg, sedangkan satuan item ini {satuan}.</p>}
          </div>
        )
      })}
    </div>
  )
}
