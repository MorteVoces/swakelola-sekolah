import type { PejabatProyek, PeranPejabat } from '../../lib/db-types'
import { formatTanggal } from '../../lib/format'

interface Props {
  /** peran = pejabat sekolah dari pejabat_proyek; nama = penanda tangan lain (mis. pengawas dari daftar anggota). */
  kolom: { judul: string; peran?: PeranPejabat; nama?: string; nip?: string; pengantar?: string }[]
  pejabat: PejabatProyek[]
  lokasi?: string
  tanggal?: string
}

export function BlokTandaTangan({ kolom, pejabat, lokasi, tanggal }: Props) {
  return (
    <div className="ttd">
      {(lokasi || tanggal) && (
        <p className="ttd-tempat">{[lokasi, tanggal ? formatTanggal(tanggal) : ''].filter(Boolean).join(', ')}</p>
      )}
      <div className="ttd-kolom" style={{ gridTemplateColumns: `repeat(${kolom.length}, 1fr)` }}>
        {kolom.map((k) => {
          const p: Pick<PejabatProyek, 'nama' | 'nip'> | undefined =
            k.peran ? pejabat.find((x) => x.peran === k.peran) : k.nama ? { nama: k.nama, nip: k.nip ?? null } : undefined
          return (
            <div key={`${k.peran ?? ''}${k.judul}`}>
              {kolom.some((x) => x.pengantar) && <p>{k.pengantar ?? '\u00a0'}</p>}
              <p>{k.judul},</p>
              {/* Ruang tanda tangan basah */}
              <div className="ttd-ruang" data-sig-spacer />
              {p ? (
                <>
                  <p className="ttd-nama">{p.nama}</p>
                  {p.nip && <p>NIP. {p.nip}</p>}
                </>
              ) : (
                <p>(..............................)</p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
