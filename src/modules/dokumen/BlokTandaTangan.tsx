import type { CSSProperties, ReactNode } from 'react'
import type { PejabatProyek } from '../../lib/db-types'
import { formatTanggal } from '../../lib/format'
import { keKolomBlok, UKURAN_BAWAAN, type KolomBlok, type UkuranTtd } from './atur-core'
import { useAtur, useLokasiDokumen } from './AturDokumen'
import { TeksUbah } from './TeksUbah'

interface Props {
  /** Susunan bawaan. peran = pejabat sekolah dari pejabat_proyek; nama = penanda tangan lain (mis. pengawas dari daftar anggota). */
  kolom: KolomBlok[]
  pejabat: PejabatProyek[]
  lokasi?: string
  tanggal?: string
  /** Pembeda bila satu dokumen punya beberapa blok dengan penanda tangan berbeda. */
  bagian?: string
  /** Kolom disusun ke bawah, ringkas, tanpa koma: formulir penilaian kerusakan. */
  tumpuk?: boolean
}

/** Blok tanda tangan dokumen. Di halaman cetak susunannya mengikuti Atur TTD jenis dokumen itu. */
export function BlokTandaTangan(p: Props) {
  return useAtur() ? <BlokTerhubung {...p} /> : <Blok {...p} tempat={tempat(p)} />
}

const tempat = (p: Props) => [p.lokasi, p.tanggal ? formatTanggal(p.tanggal) : ''].filter(Boolean).join(', ')

function BlokTerhubung(p: Props) {
  const atur = useAtur()!
  const l = useLokasiDokumen()
  if (!l) return <Blok {...p} tempat={tempat(p)} />
  const dokumen = p.bagian ? `${l.dokumen}-${p.bagian}` : l.dokumen
  const s = atur.susunan(dokumen)
  const diatur = atur.sedangDiatur === dokumen
  return (
    <div data-blok-ttd className={diatur ? 'ttd-diatur' : undefined} aria-busy={atur.muat || undefined}>
      {atur.boleh(dokumen) && (
        <div className="no-print ttd-atur">
          <button type="button" className="btn btn-sm" aria-pressed={diatur} onClick={(e) => atur.aturTtd({ dokumen, bawaan: p.kolom, blok: e.currentTarget.closest('[data-blok-ttd]') })}>Atur TTD</button>
        </div>
      )}
      <Blok {...p} kolom={s ? keKolomBlok(s.kolom, p.kolom, atur.sumber) : p.kolom} ukuran={s?.ukuran}
        tempat={tempat(p) && <TeksUbah kunci={`tempat-tanggal${p.bagian ? `-${p.bagian}` : ''}`} awal={tempat(p)} label="Tempat dan tanggal tanda tangan" />} />
    </div>
  )
}

function Blok({ kolom, pejabat, tempat, ukuran, tumpuk }: Pick<Props, 'kolom' | 'pejabat' | 'tumpuk'> & { tempat: ReactNode; ukuran?: UkuranTtd }) {
  const gaya = { '--ttd-ruang': `${ukuran?.ruang ?? UKURAN_BAWAAN.ruang}mm`, fontSize: ukuran?.teks && ukuran.teks !== 100 ? `${ukuran.teks / 100}em` : undefined } as CSSProperties
  if (tumpuk) return (
    <div className="ttd-tumpuk" style={gaya}>
      {tempat && <p>{tempat}</p>}
      {kolom.map((k, i) => {
        const p = k.peran ? pejabat.find((x) => x.peran === k.peran) : undefined
        const nama = p?.nama ?? k.nama
        const nip = p?.nip ?? k.nip
        return (
          <div key={i}>
            {k.pengantar && <p><strong>{k.pengantar}</strong></p>}
            <p>{k.judul}</p>
            <div className="ttd-ruang" data-sig-spacer />
            <p>({nama || '.............................................'})</p>
            {nip && <p>NIP. {nip}</p>}
          </div>
        )
      })}
    </div>
  )
  return (
    <div className="ttd" style={gaya}>
      {tempat && <p className="ttd-tempat">{tempat}</p>}
      <div className="ttd-kolom" style={{ gridTemplateColumns: `repeat(${kolom.length}, 1fr)` }}>
        {kolom.map((k, i) => {
          const p: Pick<PejabatProyek, 'nama' | 'nip'> | undefined =
            k.peran ? pejabat.find((x) => x.peran === k.peran) : k.nama ? { nama: k.nama, nip: k.nip ?? null } : undefined
          return (
            <div key={i}>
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
