// Satuan sebagai dropdown (daftar per jenis) dengan pilihan "Lainnya…" untuk satuan di luar daftar.
import { useState, type KeyboardEvent } from 'react'
import { List } from 'lucide-react'
import { satuanTampil } from '../../lib/format'
import { DAFTAR_SATUAN, satuanDaftar, type JenisSatuan } from './satuan-core'

const LAIN = '__lain'

export function PilihSatuan(p: {
  jenis: JenisSatuan
  value: string
  onChange: (v: string) => void
  id?: string
  'aria-label'?: string
  className?: string
  disabled?: boolean
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void
}) {
  const cocok = satuanDaftar(p.jenis, p.value)
  const [lain, setLain] = useState(!!p.value.trim() && !cocok)
  if (lain || (!!p.value.trim() && !cocok)) {
    return (
      <div className="flex items-center gap-1">
        <input id={p.id} aria-label={p['aria-label']} className={p.className ?? 'input'} value={p.value} disabled={p.disabled} autoFocus={lain && !p.value}
          placeholder="Satuan" maxLength={20} onChange={(e) => p.onChange(e.target.value)} onKeyDown={p.onKeyDown} />
        <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label="Pilih dari daftar satuan" disabled={p.disabled}
          onClick={() => { setLain(false); p.onChange('') }}><List aria-hidden="true" strokeWidth={1.75} size={15} /></button>
      </div>
    )
  }
  return (
    <select id={p.id} aria-label={p['aria-label']} className={p.className ?? 'input'} value={cocok ?? ''} disabled={p.disabled} onKeyDown={p.onKeyDown}
      onChange={(e) => { if (e.target.value === LAIN) { setLain(true); p.onChange('') } else p.onChange(e.target.value) }}>
      <option value="">Pilih</option>
      {DAFTAR_SATUAN[p.jenis].map((s) => <option key={s} value={s}>{satuanTampil(s)}</option>)}
      <option value={LAIN}>Lainnya…</option>
    </select>
  )
}
