// Logika murni repositori dokumen proyek (tanpa React/Supabase).
export type FolderBerkas = 'kontrak' | 'gambar' | 'administrasi' | 'laporan' | 'foto' | 'lainnya'

export const FOLDER_BERKAS: Record<FolderBerkas, string> = {
  kontrak: 'Kontrak & SK',
  gambar: 'Gambar & desain',
  administrasi: 'Administrasi',
  laporan: 'Laporan',
  foto: 'Foto & gambar lain',
  lainnya: 'Lainnya',
}

export const BATAS_BERKAS = 20 * 1024 * 1024

/** Nama berkas yang aman dipakai sebagai kunci storage; ekstensi dipertahankan. */
export function namaAman(nama: string): string {
  const titik = nama.lastIndexOf('.')
  const ext = titik > 0 ? nama.slice(titik).replace(/[^A-Za-z0-9.]/g, '').slice(0, 12) : ''
  const dasar = (titik > 0 ? nama.slice(0, titik) : nama).normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '')
  return (dasar || 'berkas').slice(0, 100 - ext.length) + ext
}

export const pathBerkas = (proyekId: string, acak: string, nama: string) => `${proyekId}/${acak}/${namaAman(nama)}`

export function validasiBerkas(f: { name: string; size: number }): string | null {
  if (f.size <= 0) return `${f.name} kosong.`
  if (f.size > BATAS_BERKAS) return `${f.name} lebih dari 20 MB.`
  return null
}

export function formatUkuran(b: number): string {
  const f = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 })
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${f(b / 1024)} KB`
  return `${f(b / 1024 / 1024)} MB`
}

export function tebakFolder(nama: string, mime: string): FolderBerkas {
  if (/\.(dwg|dxf|skp|rvt|ifc)$/i.test(nama)) return 'gambar'
  if (mime.startsWith('image/')) return 'foto'
  return 'lainnya'
}

// ---- Bangunan foto eksterior: satu proyek bisa punya beberapa bangunan, masing-masing empat tampak ----
export const BANGUNAN_AWAL = 'Bangunan 1'

/** Nama bangunan urut kemunculan (baris tersimpan lalu yang baru ditambah di layar); kosong = satu bangunan bawaan. */
export function daftarBangunan(baris: { bangunan: string }[], tambahan: string[] = []): string[] {
  const xs = [...new Set([...baris.map((b) => b.bangunan), ...tambahan])]
  return xs.length ? xs : [BANGUNAN_AWAL]
}

export function namaBangunanBaru(ada: string[]): string {
  for (let n = ada.length + 1; ; n++) if (!ada.includes(`Bangunan ${n}`)) return `Bangunan ${n}`
}
