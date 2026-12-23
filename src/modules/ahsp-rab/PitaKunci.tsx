// Pita "terkunci" untuk RAB yang sudah dicek & dikunci pengawas / kurva S yang sudah disahkan: menjelaskan kenapa tidak bisa diubah dan jalurnya.
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'

const TEKS = {
  rab: {
    judul: 'RAB terkunci karena sudah dicek pengawas',
    isi: 'Perubahan volume atau item hanya lewat CCO oleh pengawas. Kurva S rencana disusun dan disahkan terpisah; setelah sah, perubahan jadwal lewat revisi jadwal oleh pengawas. Mendesak? Minta izin Team Leader untuk membuka kunci.',
  },
  jadwal: {
    judul: 'Kurva S rencana terkunci karena sudah disahkan',
    isi: 'Perubahan jadwal hanya lewat revisi jadwal yang diajukan pengawas dan disetujui Team Leader. Mendesak? Minta izin Team Leader untuk membuka kunci.',
  },
}

export function PitaKunci(p: { jenis: 'rab' | 'jadwal'; teamLeader: boolean; onBukaKunci?: () => void; keCco?: string }) {
  const t = TEKS[p.jenis]
  return (
    <div role="status" className="pita-kunci">
      <Lock aria-hidden="true" strokeWidth={1.75} size={20} className="shrink-0" />
      <div className="grow min-w-0 space-y-1">
        <p className="font-semibold">{t.judul}</p>
        <p className="text-sm">{t.isi}</p>
      </div>
      {p.keCco && <Link to={p.keCco} className="btn btn-sm">Lihat CCO</Link>}
      {p.teamLeader && p.onBukaKunci && <button type="button" className="btn btn-sm" onClick={p.onBukaKunci}>Buka kunci</button>}
    </div>
  )
}
