import type { SumberFoto } from '../../lib/db-types'

/** Tombol pilih foto: kamera langsung, atau berkas dari perangkat. */
export function PilihFile({ label, sumber, utama = false, onPilih }: { label: string; sumber: SumberFoto; utama?: boolean; onPilih: (f: File[], s: SumberFoto) => void }) {
  return (
    <label className={`btn ${utama ? 'btn-primary' : ''} cursor-pointer focus-within:ring-2`}>
      {label}
      <input type="file" accept="image/*" multiple className="sr-only" {...(sumber === 'kamera' ? { capture: 'environment' } : {})}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length) onPilih(files, sumber)
        }} />
    </label>
  )
}
