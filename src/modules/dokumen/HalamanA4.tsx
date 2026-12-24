import { createContext, useContext, type ReactNode } from 'react'
import { AreaCetak, cetakArea } from './AreaCetak'
import { KERTAS, kodeKertas, type KodeKertas } from './kertas-core'

interface Props {
  namaFile: string
  orientasi?: 'portrait' | 'landscape'
  /** Tanpa kaki halaman (sampul, papan nama, kuitansi). */
  polos?: boolean
  children: ReactNode
}

/** Pilihan kertas dari halaman Cetak; di dalam bundel tiap dokumen hanya menyumbang lembarnya, tombol cetak milik halaman bundel. */
export type PilihanKertas = (orientasi: 'portrait' | 'landscape') => KodeKertas
export const KonteksBundel = createContext<PilihanKertas | null>(null)
export const kertasBawaan: PilihanKertas = (orientasi) => kodeKertas(orientasi)

export function HalamanA4({ namaFile, orientasi = 'portrait', polos, children }: Props) {
  const bundel = useContext(KonteksBundel)
  const kertas = (bundel ?? kertasBawaan)(orientasi)
  const k = KERTAS[kertas]
  const lembar = (
    <article className={`halaman-a4 ${k.w > k.h ? 'landscape' : 'portrait'}${bundel ? ' bundel-dok' : ''}`} data-orientasi={orientasi} data-kertas={kertas} data-polos={polos || undefined}>
      {children}
    </article>
  )
  if (bundel) return lembar
  const judul = namaFile.replace(/\.pdf$/, '')
  return (
    <div className="space-y-3">
      <div className="no-print flex justify-end">
        <button type="button" className="btn btn-primary" onClick={() => void cetakArea(judul)}>Cetak / simpan PDF</button>
      </div>
      <AreaCetak keterangan={judul}>{lembar}</AreaCetak>
    </div>
  )
}
