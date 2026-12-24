// Area pratinjau yang dicetak: mengecilkan kertas supaya muat di layar, dan saat mencetak menyisakan lembarnya saja,
// memberi nomor halaman, serta mengecilkan lembar yang lebih sedikit dari satu halaman.
import { useEffect, useRef, type ReactNode } from 'react'
import { cariMuat, cssKakiHalaman, KERTAS, KODE_KERTAS, PX_PER_MM, type KodeKertas } from './kertas-core'

function pasangCetak(area: HTMLElement) {
  for (let el: HTMLElement = area; el !== document.body && el.parentElement; el = el.parentElement) {
    for (const x of Array.from(el.parentElement.children)) if (x !== el) x.classList.add('cetak-sembunyi')
    el.parentElement.classList.add('cetak-leluhur')
  }
  area.classList.add('cetak-leluhur', 'cetak-ukur')
  const lembar = Array.from(area.querySelectorAll<HTMLElement>('.halaman-a4')).filter((x) => !x.closest('.lembar-lewat'))
  for (const x of lembar) {
    const k = KERTAS[x.dataset.kertas as KodeKertas]
    // Dokumen yang memang berganti halaman di tengah (.dok-halaman-baru) tidak bisa diukur dari tinggi totalnya
    if (!k || x.querySelector('.dok-halaman-baru')) continue
    const margin = 2 * k.margin
    const muat = cariMuat((z) => {
      x.style.width = `${(k.w - margin) / z + margin}mm`
      return x.offsetHeight - margin * PX_PER_MM
    }, (k.h - margin) * PX_PER_MM)
    x.style.width = ''
    x.style.setProperty('--muat', String(muat))
  }
  area.classList.remove('cetak-ukur')
}

function lepasCetak() {
  for (const c of ['cetak-sembunyi', 'cetak-leluhur']) document.querySelectorAll(`.${c}`).forEach((x) => x.classList.remove(c))
}

const belumSiap = (area: Element | null) =>
  !!area && (Array.from(area.querySelectorAll('.animate-pulse, [aria-busy="true"]')).some((x) => !x.closest('.lembar-lewat')) || Array.from(area.querySelectorAll('img')).some((g) => !g.complete))

/** Cetak setelah semua lembar dan foto selesai dimuat (paling lama 15 detik); nama berkas PDF mengikuti `judul`. */
export async function cetakArea(judul: string) {
  const area = document.querySelector('.area-cetak')
  for (let i = 0; i < 75 && belumSiap(area); i++) await new Promise((r) => setTimeout(r, 200))
  const lama = document.title
  document.title = judul
  window.print()
  document.title = lama
}

export function AreaCetak({ keterangan, asli, children }: { keterangan: string; asli?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const area = ref.current!
    const siap = () => pasangCetak(area)
    window.addEventListener('beforeprint', siap)
    window.addEventListener('afterprint', lepasCetak)
    const muatLayar = () => {
      const lebar = area.clientWidth
      if (lebar > 0) for (const k of KODE_KERTAS) area.style.setProperty(`--layar-${k}`, String(Math.min(1, lebar / (KERTAS[k].w * PX_PER_MM))))
    }
    muatLayar()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(muatLayar)
    ro?.observe(area)
    return () => { ro?.disconnect(); window.removeEventListener('beforeprint', siap); window.removeEventListener('afterprint', lepasCetak); lepasCetak() }
  }, [])
  return (
    <div className="pratinjau-a4">
      <style>{cssKakiHalaman(keterangan)}</style>
      <div ref={ref} className={`area-cetak${asli ? ' ukuran-asli' : ''}`}>{children}</div>
    </div>
  )
}
