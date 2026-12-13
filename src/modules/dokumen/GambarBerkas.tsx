import { useUrlBerkas } from '../proyek/api-berkas'

/** Gambar privat (logo). Dirender hanya bila path ada, supaya dokumen tanpa berkas tidak memanggil Storage. */
export function GambarBerkas({ path, alt, className }: { path: string; alt: string; className?: string }) {
  const q = useUrlBerkas(path)
  if (!q.data) return null
  return <img src={q.data} alt={alt} className={className} />
}
