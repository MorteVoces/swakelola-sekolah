import type { PejabatProyek, PeranPejabat } from '../../lib/db-types'
import { formatTanggal } from '../../lib/format'
import { GambarBerkas } from './GambarBerkas'

interface Props {
  /** peran = pejabat sekolah dari pejabat_proyek; nama = penanda tangan lain (mis. pengawas dari daftar anggota). */
  kolom: { judul: string; peran?: PeranPejabat; nama?: string }[]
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
          const p: Pick<PejabatProyek, 'nama' | 'nip' | 'ttd_path'> | undefined =
            k.peran ? pejabat.find((x) => x.peran === k.peran) : k.nama ? { nama: k.nama, nip: null } : undefined
          return (
            <div key={k.peran ?? k.judul}>
              <p>{k.judul},</p>
              <div className="ttd-ruang" data-sig-spacer>
                {p?.ttd_path && <GambarBerkas path={p.ttd_path} alt={`Tanda tangan ${p.nama}`} className="ttd-gambar" />}
              </div>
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
