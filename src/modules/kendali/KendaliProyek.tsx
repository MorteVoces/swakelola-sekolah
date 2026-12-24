// Bagian Team Leader di dashboard satu proyek: keputusan yang menunggu, yang belum disiapkan, dan uangnya di proyek ini.
import { Link } from 'react-router-dom'
import type { Proyek } from '../../lib/db-types'
import { formatRupiah } from '../../lib/format'
import { useUangTl } from '../uang-tl/api-uang-tl'
import { jumlahUang } from '../uang-tl/uang-tl-core'
import { useTimSemua } from './api-kendali'
import { PerluKeputusan } from './PerluKeputusan'

export function KendaliProyek({ proyek }: { proyek: Proyek }) {
  const tanda = useTimSemua([proyek], !proyek.diarsipkan_pada)?.get(proyek.id)?.tanda ?? []
  const uang = useUangTl(true).data?.filter((u) => u.proyek_id === proyek.id)
  return (
    <>
      <PerluKeputusan proyek={[proyek]} satu />
      {tanda.length > 0 && (
        <div className="list-row flex flex-wrap items-center gap-2" role="status">
          {tanda.map((x) => <span key={x} className="badge warn">{x}</span>)}
          <Link to={`/proyek/${proyek.id}/info`} className="btn btn-sm ml-auto">Lengkapi</Link>
        </div>
      )}
      {uang && (
        <div className="list-row flex flex-wrap items-center gap-2 text-sm">
          <p className="mr-auto min-w-0"><span className="font-semibold">Keuangan Team Leader</span>{uang.length ? <> · Sisa <strong className="num">{formatRupiah(jumlahUang(uang).sisa)}</strong></> : ' · Belum ada catatan'}</p>
          <Link to={`/keuangan?proyek=${proyek.id}`} className="btn btn-sm">Buka</Link>
        </div>
      )}
    </>
  )
}
