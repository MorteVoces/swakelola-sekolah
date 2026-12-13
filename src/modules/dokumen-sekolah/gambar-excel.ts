// Foto galeri (WebP/SVG) diubah ke JPEG lewat canvas supaya bisa disisipkan ke Excel. Gagal muat = tanpa gambar.
import type { Gambar } from './excel-sekolah'

export async function muatGambarJpeg(url: string | undefined, lebarMaks = 640): Promise<Gambar | undefined> {
  if (!url) return undefined
  try {
    const blob = await (await fetch(url)).blob()
    const src = URL.createObjectURL(blob)
    try {
      const img = new Image()
      img.src = src
      await img.decode()
      const skala = Math.min(1, lebarMaks / (img.naturalWidth || lebarMaks))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round((img.naturalWidth || lebarMaks) * skala))
      c.height = Math.max(1, Math.round((img.naturalHeight || lebarMaks * 0.75) * skala))
      const g = c.getContext('2d')
      if (!g) return undefined
      g.fillStyle = 'white'
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(img, 0, 0, c.width, c.height)
      const jpeg = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85))
      return jpeg ? { buffer: await jpeg.arrayBuffer(), ext: 'jpeg' } : undefined
    } finally {
      URL.revokeObjectURL(src)
    }
  } catch {
    return undefined
  }
}
