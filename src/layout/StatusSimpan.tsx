// Penanda status simpan otomatis di samping tombol simpan.
import type { StatusSimpan } from '../lib/useSimpanOtomatis'

const LABEL: Record<StatusSimpan, string> = {
  tersimpan: 'Tersimpan otomatis', menunggu: 'Menunggu disimpan…', menyimpan: 'Menyimpan…', 'tidak-valid': 'Belum tersimpan: periksa isian', galat: 'Belum tersimpan',
}
export function StatusSimpanOtomatis({ status, pesan }: { status: StatusSimpan; pesan?: string | null }) {
  return (
    <span className={status === 'galat' ? 'field-error' : 'text-xs'} style={status === 'galat' ? undefined : { color: 'var(--text-secondary)' }} aria-live="polite">
      {status === 'galat' && pesan ? `${LABEL.galat}: ${pesan}` : LABEL[status]}
    </span>
  )
}
