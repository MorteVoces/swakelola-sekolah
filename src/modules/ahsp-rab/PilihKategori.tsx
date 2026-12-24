// Kategori sumber daya: tinggal pilih dari daftar, atau tulis kategori baru.
import { useState } from 'react'
import { List } from 'lucide-react'

const BARU = '__baru'

export function PilihKategori(p: { id: string; pilihan: string[]; value: string; onChange: (v: string) => void }) {
  const [baru, setBaru] = useState(false)
  if (baru) {
    return (
      <div className="flex items-center gap-1">
        <input id={p.id} className="input" value={p.value} autoFocus maxLength={80} placeholder="Nama kategori baru" onChange={(e) => p.onChange(e.target.value)} />
        <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label="Pilih dari daftar kategori" onClick={() => { setBaru(false); p.onChange('') }}>
          <List aria-hidden="true" strokeWidth={1.75} size={15} />
        </button>
      </div>
    )
  }
  return (
    <select id={p.id} className="input" value={p.value} onChange={(e) => { if (e.target.value === BARU) { setBaru(true); p.onChange('') } else p.onChange(e.target.value) }}>
      {!p.value && <option value="">Pilih</option>}
      {[...new Set([...p.pilihan, ...(p.value ? [p.value] : [])])].map((k) => <option key={k} value={k}>{k}</option>)}
      <option value={BARU}>Kategori baru…</option>
    </select>
  )
}
