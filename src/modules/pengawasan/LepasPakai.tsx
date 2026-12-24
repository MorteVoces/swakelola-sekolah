// Tombol melepas foto dari satu laporan tambahan; fotonya tetap di galeri dan di laporan lainnya.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Foto, FotoPakai } from '../../lib/db-types'
import { lepasPakai } from './api-galeri'
import { teksFoto } from './PilihDariGaleri'

export function LepasPakai({ proyekId, foto, cocok, kelas = 'w-full' }: { proyekId: string; foto: Foto; cocok: (p: FotoPakai) => boolean; kelas?: string }) {
  const qc = useQueryClient()
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const pakai = (foto.pakai ?? []).find(cocok)
  if (!pakai) return null
  async function lepas() {
    setProses(true); setGalat(null)
    try { await lepasPakai(pakai!.id); await qc.invalidateQueries({ queryKey: ['foto', proyekId] }) }
    catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal melepas foto') }
    setProses(false)
  }
  return (
    <>
      <button type="button" className={`btn btn-sm btn-ghost ${kelas}`} disabled={proses} aria-label={`Lepas foto ${teksFoto(foto)} dari sini`} onClick={() => void lepas()}>Lepas</button>
      {galat && <p className="field-error" role="alert">{galat}</p>}
    </>
  )
}
