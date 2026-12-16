// Logistik: buku material masuk/keluar per jenis material (format BUKU MATERIAL klien) dan nomor urut BPB.
export interface Mutasi { id: string; tanggal: string; nama: string; satuan: string; jenis: 'masuk' | 'keluar'; volume: number; keterangan: string; nomor_bpb: string }
export interface BarisBukuMaterial { id: string; no: number; tanggal: string; nomor_bpb: string; masuk: number | null; keluar: number | null; sisa: number; keterangan: string }
export interface BukuMaterial { kunci: string; nama: string; satuan: string; baris: BarisBukuMaterial[]; masuk: number; keluar: number; sisa: number }

const bulat = (n: number) => Math.round(n * 1e4) / 1e4

/** Satu buku per material (nama + satuan, tanpa beda huruf besar), urut nama; baris urut tanggal lalu urutan catat. */
export function bukuMaterial(mutasi: Mutasi[]): BukuMaterial[] {
  const peta = new Map<string, { nama: string; satuan: string; isi: { m: Mutasi; i: number }[] }>()
  mutasi.forEach((m, i) => {
    const nama = m.nama.trim()
    const k = `${nama.toLowerCase()}|${m.satuan.trim().toLowerCase()}`
    const g = peta.get(k) ?? { nama: nama.charAt(0).toUpperCase() + nama.slice(1), satuan: m.satuan.trim(), isi: [] }
    g.isi.push({ m, i })
    peta.set(k, g)
  })
  return [...peta].map(([kunci, g]) => {
    let sisa = 0
    const baris = g.isi.sort((a, b) => a.m.tanggal.localeCompare(b.m.tanggal) || a.i - b.i).map(({ m }, n) => {
      sisa = bulat(sisa + (m.jenis === 'masuk' ? m.volume : -m.volume))
      return { id: m.id, no: n + 1, tanggal: m.tanggal, nomor_bpb: m.nomor_bpb ?? '', masuk: m.jenis === 'masuk' ? m.volume : null, keluar: m.jenis === 'keluar' ? m.volume : null, sisa, keterangan: m.keterangan }
    })
    const masuk = bulat(baris.reduce((s, b) => s + (b.masuk ?? 0), 0))
    const keluar = bulat(baris.reduce((s, b) => s + (b.keluar ?? 0), 0))
    return { kunci, nama: g.nama, satuan: g.satuan, baris, masuk, keluar, sisa: bulat(masuk - keluar) }
  }).sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
}

/** Nomor urut BPB (Buku Penerimaan Barang) berikutnya: angka terbesar di depan nomor yang ada + 1. */
export function nomorBpbBerikut(mutasi: Pick<Mutasi, 'nomor_bpb'>[]): string {
  const maks = mutasi.reduce((s, m) => Math.max(s, Number(/^\s*(\d+)/.exec(m.nomor_bpb ?? '')?.[1] ?? 0)), 0)
  return String(maks + 1)
}
