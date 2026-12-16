import { createContext, useContext, type ReactNode } from 'react'

interface Props {
  namaFile: string
  orientasi?: 'portrait' | 'landscape'
  children: ReactNode
}

/** Di dalam bundel, tiap dokumen hanya menyumbang isinya; tombol cetak & lembar A4 milik halaman bundel. */
export const KonteksBundel = createContext(false)

export function HalamanA4({ namaFile, orientasi = 'portrait', children }: Props) {
  const bundel = useContext(KonteksBundel)
  if (bundel) return <section className="bundel-dok" data-orientasi={orientasi}>{children}</section>
  function cetak() {
    const judulLama = document.title
    document.title = namaFile.replace(/\.pdf$/, '')
    window.print()
    document.title = judulLama
  }
  return (
    <div className="space-y-3">
      <div className="no-print flex justify-end">
        <button type="button" className="btn btn-primary" onClick={cetak}>Cetak / simpan PDF</button>
      </div>
      <div className="pratinjau-a4">
        <article className={`halaman-a4 ${orientasi}`} data-orientasi={orientasi}>
          {children}
        </article>
      </div>
      {orientasi === 'landscape' && <style>{'@page { size: A4 landscape; margin: 12mm }'}</style>}
    </div>
  )
}
