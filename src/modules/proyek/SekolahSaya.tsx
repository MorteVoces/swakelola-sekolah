// "Sekolah saya": daftar sekolah yang diawasi pengguna, yang belum diisi minggu ini di atas.
import { Link } from 'react-router-dom'
import type { Proyek } from '../../lib/db-types'
import { statusMingguIni } from '../pengawasan/harian-core'
import { formatPersen } from '../pengawasan/ringkas'

export interface RingkasSekolah {
  ring: { progresFisik: number; deviasi: number; rencanaSekarang: number }
  tanggalHarian?: string[]
}

export function SekolahSaya({ proyek, ringkas, hariIni }: { proyek: Proyek[]; ringkas: Map<string, RingkasSekolah>; hariIni: string }) {
  const baris = proyek.map((p) => {
    const r = ringkas.get(p.id)
    return { p, r, s: statusMingguIni({ tanggalMulai: p.tanggal_mulai, durasiHari: p.durasi_hari, hariIni, tanggalLaporan: r?.tanggalHarian ?? [] }) }
  }).sort((a, b) => Number(!!a.s?.sudahDiisi) - Number(!!b.s?.sudahDiisi) || a.p.nama_sekolah.localeCompare(b.p.nama_sekolah))
  const utama = baris.find((b) => b.s && !b.s.sudahDiisi)?.p.id
  return (
    <section className="space-y-3" aria-label="Sekolah saya">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Sekolah saya</h2>
        <p className="form-ket">Digunakan untuk: memilih sekolah yang mau dilaporkan. Yang belum diisi minggu ini selalu di atas.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {baris.map(({ p, r, s }) => (
          <article key={p.id} className="grup-form space-y-2">
            <div className="flex items-start gap-2">
              <h3 className="font-semibold mr-auto">{p.nama_sekolah}</h3>
              {s && <span className={`badge ${s.sudahDiisi ? 'ok' : 'warn'}`}>{s.sudahDiisi ? 'Sudah diisi' : 'Belum diisi'}</span>}
            </div>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{s ? `Minggu ke-${s.minggu} dari ${s.nMinggu}` : 'Proyek belum mulai'}</p>
            {r && (
              <p className="text-sm num">
                Rencana {formatPersen(r.ring.rencanaSekarang)} · Realisasi {formatPersen(r.ring.progresFisik)} ·{' '}
                <span className={`badge ${r.ring.deviasi < -5 ? 'bad' : r.ring.deviasi < 0 ? 'warn' : 'ok'}`}>Deviasi {r.ring.deviasi > 0 ? '+' : ''}{formatPersen(r.ring.deviasi)}</span>
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {s && <Link to={`/proyek/${p.id}/harian/minggu/${s.minggu}`} className={`btn btn-sm${p.id === utama ? ' btn-primary' : ''}`}>Isi minggu ke-{s.minggu}</Link>}
              <Link to={`/proyek/${p.id}`} className="btn btn-sm btn-ghost">Buka proyek</Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
