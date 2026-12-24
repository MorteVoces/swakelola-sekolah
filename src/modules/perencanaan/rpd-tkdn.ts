// TKDN tiap baris dan sub total RPD. Biaya yang bukan dari item RAB (persen, mebelair ketikan lama) dihitung "belum diisi".
import type { RabItem, RabKomponen } from '../../lib/db-types'
import { hitungRab } from '../ahsp-rab/ahsp-core'
import { formatDesTetap } from '../ahsp-rab/desimal'
import { keBarisRab } from '../ahsp-rab/rab-data'
import { gabungTkdn, hitungTkdn, type NilaiTkdn } from '../ahsp-rab/tkdn-core'
import type { BarisRpdGuna, susunRpd } from './perencanaan-core'

export const persenTkdn = (t: NilaiTkdn | undefined) => (t?.persen == null ? '' : formatDesTetap(t.persen, 2, 2))

export function tkdnRpd(r: ReturnType<typeof susunRpd>, item: RabItem[], komponen: RabKomponen[]) {
  const baris = keBarisRab(item, komponen)
  const t = hitungTkdn(baris, hitungRab(baris))
  const per = new Map<BarisRpdGuna, NilaiTkdn>()
  const kosong = (b: BarisRpdGuna): NilaiTkdn => ({ persen: null, nilai: null, kurang: [b.uraian] })
  for (const b of [...r.a, ...r.b, ...r.c]) per.set(b, (b.menuId ? t.perMenu.get(b.menuId) : b.itemId ? t.item.get(b.itemId) : undefined) ?? kosong(b))
  const sub = (xs: BarisRpdGuna[]) => gabungTkdn(xs.map((b) => ({ nama: b.uraian, jumlah: BigInt(Math.round(b.jumlah)), t: per.get(b)! })))
  return { baris: per, subA: sub(r.a), subB: sub(r.b), subC: sub(r.c), total: sub([...r.a, ...r.b, ...r.c]) }
}
