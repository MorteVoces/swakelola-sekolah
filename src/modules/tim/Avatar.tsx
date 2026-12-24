import { inisial } from './petugas-core'

/** Lingkaran inisial; warnanya tetap untuk orang yang sama. */
export function Avatar({ id, nama }: { id: string; nama: string }) {
  const n = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) % 5
  return <span className={`avatar avatar-${n + 1}`} aria-hidden="true">{inisial(nama)}</span>
}
