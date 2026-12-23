// Wadah tabel yang bisa digeser ke samping, juga dengan panah keyboard. Untuk tabel tanpa tombol atau isian di dalamnya.
import type { ReactNode } from 'react'

export function Gulir({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return <div className={`gulir${className ? ` ${className}` : ''}`} role="region" aria-label={label} tabIndex={0}>{children}</div>
}
