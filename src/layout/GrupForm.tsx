// Grup form berkontras: pita judul + keterangan "Digunakan untuk: …", supaya form panjang terbagi jelas.
import { useId, type ReactNode } from 'react'

export function GrupForm(p: { judul: string; kegunaan: string; nada?: 'biasa' | 'utama' | 'peringatan'; className?: string; children: ReactNode }) {
  const id = useId()
  const nada = p.nada && p.nada !== 'biasa' ? ` is-${p.nada}` : ''
  return (
    <section className={`grup-form${nada}${p.className ? ` ${p.className}` : ''}`} aria-labelledby={id}>
      <div className="grup-form-kepala">
        <h3 id={id} className="font-semibold">{p.judul}</h3>
        <p className="form-ket">Digunakan untuk: {p.kegunaan}</p>
      </div>
      <div className="space-y-2">{p.children}</div>
    </section>
  )
}
