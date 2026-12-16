// Jadwal pelaksanaan klasik (time schedule): bobot item per minggu, rencana mingguan & kumulatif, kelompok bulan.
import { rentangMinggu } from './progres-core'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const dua = (n: number) => Math.round(n * 100) / 100

export function susunJadwalKlasik(o: {
  item: { id: string; bobot: number }[]
  jadwal: { rab_item_id: string; minggu_mulai: number; minggu_selesai: number }[]
  nMinggu: number
}) {
  const jad = new Map(o.jadwal.map((j) => [j.rab_item_id, j]))
  const perItem = new Map<string, (number | null)[]>()
  const mingguan = new Array<number>(o.nMinggu).fill(0)
  for (const i of o.item) {
    const j = jad.get(i.id)
    const baris = new Array<number | null>(o.nMinggu).fill(null)
    if (j && i.bobot > 0) {
      const lama = j.minggu_selesai - j.minggu_mulai + 1
      for (let m = j.minggu_mulai; m <= j.minggu_selesai; m++) if (m >= 1 && m <= o.nMinggu) { baris[m - 1] = dua(i.bobot / lama); mingguan[m - 1] += i.bobot / lama }
    }
    perItem.set(i.id, baris)
  }
  let kum = 0
  return { perItem, mingguan: mingguan.map(dua), kumulatif: mingguan.map((x) => dua((kum += x))) }
}

/** Kepala bulan di atas kolom minggu (bulan dari tanggal mulai tiap minggu). */
export function kolomBulan(tanggalMulai: string, nMinggu: number): { label: string; span: number }[] {
  const hasil: { label: string; span: number }[] = []
  for (let m = 1; m <= nMinggu; m++) {
    const [y, b] = rentangMinggu(tanggalMulai, m).mulai.split('-').map(Number)
    const label = `${BULAN[b - 1]} ${y}`
    if (hasil.length && hasil[hasil.length - 1].label === label) hasil[hasil.length - 1].span++
    else hasil.push({ label, span: 1 })
  }
  return hasil
}
