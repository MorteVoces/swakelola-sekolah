// Nilai CCO: tambah/kurang per baris dan total; nilai kontrak baru tidak boleh melebihi nilai bantuan.
export interface BarisCco { volume_semula: number; volume_menjadi: number; harga_satuan: number }

export function nilaiCco(baris: BarisCco[]) {
  let tambah = 0
  let kurang = 0
  for (const b of baris) {
    // dibulatkan per sisi, sama dengan kolom jumlah semula/menjadi di tabel CCO & BA
    const selisih = Math.round(b.volume_menjadi * b.harga_satuan) - Math.round(b.volume_semula * b.harga_satuan)
    if (selisih > 0) tambah += selisih
    else kurang -= selisih
  }
  return { tambah, kurang, bersih: tambah - kurang }
}

export function cekPagu(nilaiRab: number, bersih: number, nilaiBantuan: number) {
  const baru = nilaiRab + bersih
  return { baru, melebihi: baru > nilaiBantuan }
}

/** Nomor CCO berikutnya: CCO-01, CCO-02, ... melanjutkan yang tertinggi (format lain dihitung dari jumlahnya). */
export function nomorCco(cco: { nomor: string }[]): string {
  const n = Math.max(cco.length, ...cco.map((c) => Number(/^CCO-(\d+)$/i.exec(c.nomor.trim())?.[1] ?? 0)))
  return `CCO-${String(n + 1).padStart(2, '0')}`
}
