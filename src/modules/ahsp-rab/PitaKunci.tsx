// Pita "terkunci" untuk RAB dan kurva S: menjelaskan siapa yang masih bisa membukanya. Sebelum pekerjaan lapangan mulai
// (laporan harian, MC 0%, atau CCO pertama) perencana masih boleh; sesudahnya hanya Team Leader.
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'

const TEKS = {
  rab: {
    judul: 'RAB terkunci',
    belum: 'Belum ada laporan lapangan, jadi perencana masih bisa membukanya. Kurva S ikut terbuka.',
    mulai: 'Pekerjaan lapangan sudah mulai. Perubahan volume atau item lewat CCO oleh pengawas, atau minta Team Leader membuka kunci.',
  },
  jadwal: {
    judul: 'Kurva S terkunci',
    belum: 'Belum ada laporan lapangan, jadi perencana masih bisa membukanya.',
    mulai: 'Pekerjaan lapangan sudah mulai. Perubahan jadwal lewat revisi yang diajukan pengawas dan disetujui Team Leader, atau minta Team Leader membuka kunci.',
  },
}

export function PitaKunci(p: { jenis: 'rab' | 'jadwal'; lapanganMulai: boolean; bolehBuka: boolean; onBukaKunci: () => void; keCco?: string }) {
  const t = TEKS[p.jenis]
  return (
    <div role="status" className="pita-status is-kunci">
      <Lock aria-hidden="true" strokeWidth={1.75} size={18} className="shrink-0 mt-0.5" />
      <div className="grow min-w-0">
        <p className="font-semibold">{t.judul}</p>
        <p className="text-sm">{p.lapanganMulai ? t.mulai : t.belum}</p>
      </div>
      {p.keCco && p.lapanganMulai && <Link to={p.keCco} className="btn">Lihat CCO</Link>}
      {p.bolehBuka && <button type="button" className="btn" onClick={p.onBukaKunci}>Buka kunci</button>}
    </div>
  )
}
