import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useSesi } from '../../auth/useSesi'
import { FormProyek } from './FormProyek'
import { simpanProyek } from './api'
import type { ProyekInput } from './proyek-core'

export function HalamanProyekBaru() {
  const { pengguna } = useSesi()
  const nav = useNavigate()
  const qc = useQueryClient()
  if (!pengguna?.team_leader) return <p className="text-sm">Hanya Team Leader yang bisa membuat proyek.</p>
  const simpan = async (i: ProyekInput) => {
    const id = await simpanProyek(i)
    await qc.invalidateQueries({ queryKey: ['proyek'] })
    nav(`/proyek/${id}`, { replace: true })
  }
  return (
    <section className="space-y-4">
      <h1 className="text-lg font-semibold">Proyek baru</h1>
      <FormProyek bisaUbah onSimpan={simpan} onBatal={() => nav('/')} />
    </section>
  )
}
