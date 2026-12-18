// Sel angka yang diubah langsung di tabel (pola RumpakaSupervisor): klik angka → kotak isian,
// Enter atau keluar kotak = simpan bila berubah, Esc = batal. Angka tak terbaca/negatif tidak pernah tersimpan.
import { useEffect, useId, useRef, useState } from 'react'
import { parseDesKetik } from '../modules/ahsp-rab/desimal'
import { parseRupiah } from './format'

const terbaca = (teks: string, mode: 'desimal' | 'rupiah') => {
  if (mode === 'rupiah') {
    const n = parseRupiah(teks)
    return n !== null && n >= 0
  }
  const d = parseDesKetik(teks)
  return d !== null && d >= 0n
}

export function SelAngka(p: {
  nilai: string
  label: string
  mode?: 'desimal' | 'rupiah'
  nonaktif?: boolean
  /** true = tersimpan (sel ditutup); false = gagal (isian tetap terbuka berisi ketikan). */
  onSimpan: (teks: string) => Promise<boolean>
}) {
  const mode = p.mode ?? 'desimal'
  // Angka tampilan memakai titik ribuan ("1.250,5"); isian desimal dibuka tanpa titik ribuan supaya tidak terbaca
  // sebagai desimal ("1.250" → 1,25) oleh pembaca ketikan keypad HP.
  const awalIsian = mode === 'desimal' ? p.nilai.replace(/\./g, '') : p.nilai
  const [buka, setBuka] = useState(false)
  const [teks, setTeks] = useState(p.nilai)
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const ref = useRef<HTMLInputElement>(null)
  const idGalat = useId()
  const selesai = useRef(false)

  const fokusUlang = useRef(false)
  useEffect(() => {
    if (buka) { ref.current?.focus(); ref.current?.select() }
  }, [buka])
  // Setelah simpan gagal: fokus kembali begitu isian aktif lagi (isian disabled tidak bisa difokus)
  useEffect(() => {
    if (!proses && fokusUlang.current) { fokusUlang.current = false; ref.current?.focus() }
  }, [proses])

  if (p.nonaktif) return <span className="num">{p.nilai}</span>

  async function tutup(simpan: boolean) {
    if (selesai.current) return
    selesai.current = true
    const t = teks.trim()
    if (!simpan || t === awalIsian.trim() || t === p.nilai.trim()) { setBuka(false); return }
    if (!terbaca(t, mode)) {
      setGalat('Angka tidak terbaca, perubahan dibatalkan')
      setBuka(false)
      return
    }
    setProses(true)
    const ok = await p.onSimpan(t).catch(() => false)
    if (!ok) fokusUlang.current = true
    setProses(false)
    if (ok) setBuka(false)
    else { selesai.current = false; fokusUlang.current = true }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      {buka ? (
        <input ref={ref} className="input sel-angka-isian num" aria-label={p.label} inputMode={mode === 'rupiah' ? 'numeric' : 'decimal'}
          value={teks} disabled={proses} aria-describedby={galat ? idGalat : undefined}
          onChange={(e) => setTeks(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); void tutup(true) }
            else if (e.key === 'Escape') { e.preventDefault(); void tutup(false) }
          }}
          onBlur={() => void tutup(true)} />
      ) : (
        <button type="button" className="sel-angka num" aria-label={p.label} title="Klik untuk mengubah, Enter untuk simpan"
          onClick={() => { selesai.current = false; setGalat(null); setTeks(awalIsian); setBuka(true) }}>{p.nilai}</button>
      )}
      {buka && !proses && <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Enter simpan · Esc batal</span>}
      {galat && <span id={idGalat} className="field-error" role="alert">{galat}</span>}
    </span>
  )
}
