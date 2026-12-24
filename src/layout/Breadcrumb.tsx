// Breadcrumb halaman proyek: Semua proyek › nama proyek › halaman › sub-halaman, supaya mudah kembali.
import { Fragment } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useDaftarProyek } from '../modules/proyek/api'
import { jejakNav, proyekDariPath } from './nav-core'

export function Breadcrumb() {
  const { pathname, search } = useLocation()
  const id = proyekDariPath(pathname)
  const q = useDaftarProyek()
  const nama = q.data?.find((p) => p.id === id)?.nama_sekolah ?? 'Proyek'
  const jejak = jejakNav(pathname + search, nama)
  if (!jejak.length) return null
  return (
    <nav aria-label="Breadcrumb" className={`breadcrumb no-print${jejak.length <= 3 ? ' breadcrumb-pendek' : ''}`}>
      <ol className="flex flex-wrap items-center gap-1 text-sm">
        {jejak.map((j, i) => (
          <Fragment key={`${i}-${j.label}`}>
            {i > 0 && <li aria-hidden="true" className="flex"><ChevronRight size={14} strokeWidth={1.75} /></li>}
            <li className="min-w-0">
              {j.ke ? <Link to={j.ke} className="breadcrumb-tautan">{j.label}</Link> : <span aria-current="page" className="font-semibold">{j.label}</span>}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
