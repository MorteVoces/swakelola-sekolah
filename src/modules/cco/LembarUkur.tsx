// Lembar ukuran lapangan satu item: satu baris satu segmen (Jumlah × Panjang × Lebar × Tinggi × Koefisien). Di bawah selalu
// ada satu baris kosong seperti di Excel; begitu diketik, baris itu jadi segmen baru. Di HP tiap segmen jadi kartu.
import type { KeyboardEvent } from 'react'
import { tanya } from '../../layout/Tanya'
import { Trash2 } from 'lucide-react'
import { bacaAngka } from '../../lib/angka-ketik'
import { satuanTampil } from '../../lib/format'
import { aksiAda } from '../../layout/MenuAksi'
import { PilihBaris } from '../../layout/PilihBaris'
import { KOEFISIEN_BESI, volumeSegmen, type Segmen } from './backup-core'

export interface DrafSegmen { label: string; qty: string; p: string; l: string; t: string; koef: string }
type Ukuran = keyof Omit<DrafSegmen, 'label'>
export const KOLOM: [Ukuran, string][] = [['qty', 'Jumlah'], ['p', 'Panjang'], ['l', 'Lebar'], ['t', 'Tinggi'], ['koef', 'Koefisien']]
const KOSONG: DrafSegmen = { label: '', qty: '', p: '', l: '', t: '', koef: '' }

export const teksAngka = (n: number | null) => (n == null ? '' : String(n).replace('.', ','))
export const desimal = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 })
const nilai = (s: string) => bacaAngka(s).nilai
export const keSegmen = (d: DrafSegmen): Segmen & { label: string } => ({ label: d.label.trim(), qty: nilai(d.qty), p: nilai(d.p), l: nilai(d.l), t: nilai(d.t), koef: nilai(d.koef) })
export const keDraf = (s: Segmen & { label: string }): DrafSegmen => ({ label: s.label, qty: teksAngka(s.qty), p: teksAngka(s.p), l: teksAngka(s.l), t: teksAngka(s.t), koef: teksAngka(s.koef) })
export const segmenSalah = (d: DrafSegmen) => KOLOM.some(([k]) => bacaAngka(d[k]).salah)
/** Baris yang hanya bernama atau kosong belum dihitung sebagai segmen. */
export const segmenBerisi = (d: DrafSegmen) => KOLOM.some(([k]) => d[k].trim())

export function LembarUkur({ item, segmen, boleh, proses, hp, onUbah }: {
  item: { uraian: string; satuan: string }
  segmen: DrafSegmen[]
  boleh: boolean
  proses: boolean
  hp: boolean
  onUbah: (s: DrafSegmen[]) => void
}) {
  const baris = boleh ? [...segmen, KOSONG] : segmen
  const baru = (n: number) => n === segmen.length
  const ubah = (n: number, k: keyof DrafSegmen, v: string) => {
    if (!baru(n)) return onUbah(segmen.map((x, j) => (j === n ? { ...x, [k]: v } : x)))
    // Baris kosong terisi: nama dan jumlah dilengkapi sendiri supaya cukup mengetik ukurannya
    if (v) onUbah([...segmen, { ...KOSONG, label: k === 'label' ? '' : `Segmen ${n + 1}`, qty: k === 'label' || k === 'qty' ? '' : '1', [k]: v }])
  }
  const hapus = async (ids: string[], kosongkan: () => void) => {
    if (ids.length > 1 && !await tanya(`Hapus ${ids.length} segmen? Baru berlaku setelah disimpan.`)) return
    kosongkan()
    const buang = new Set(ids.map(Number))
    onUbah(segmen.filter((_, n) => !buang.has(n)))
  }
  const enter = (e: KeyboardEvent<HTMLInputElement>, n: number, k: keyof DrafSegmen) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    e.currentTarget.closest('[data-lembar]')?.querySelector<HTMLInputElement>(`[data-sel="${n + 1}-${k}"]`)?.focus()
  }
  const isian = (s: DrafSegmen, n: number, k: keyof DrafSegmen, l: string) => (
    <input aria-label={`${l} segmen ${n + 1} ${item.uraian}`} data-sel={`${n}-${k}`} disabled={proses} value={s[k]} onChange={(e) => ubah(n, k, e.target.value)} onKeyDown={(e) => enter(e, n, k)}
      {...(k === 'label' ? { className: 'input', placeholder: baru(n) ? 'Segmen baru' : 'Mis. As 1-2', maxLength: 80 }
        : { className: `input ${hp ? 'num' : 'text-center'}`, inputMode: 'decimal' as const, list: k === 'koef' ? 'koef-besi-sni' : undefined, 'aria-invalid': bacaAngka(s[k]).salah || undefined })} />
  )
  const tombolHapus = (n: number, kosongkan: () => void) => (
    <button type="button" className="btn btn-icon btn-ghost btn-danger" aria-label={`Hapus segmen ${n + 1} ${item.uraian}`} disabled={proses} onClick={() => hapus([String(n)], kosongkan)}>
      <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  )
  const volume = (s: DrafSegmen) => (segmenBerisi(s) ? desimal(volumeSegmen(keSegmen(s))) : '')
  const besi = (
    <datalist id="koef-besi-sni">
      {KOEFISIEN_BESI.map((b) => <option key={b.nama} value={teksAngka(b.koef)}>{b.nama} mm ({teksAngka(b.koef)} kg/m)</option>)}
    </datalist>
  )
  if (!baris.length) return <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Item ini belum diukur.</p>
  if (hp) {
    return (
      <ul className="space-y-2" data-lembar="">
        {besi}
        {baris.map((s, n) => (
          <li key={n} className={`kartu-item space-y-2 p-3${baru(n) ? '' : ' is-isi'}`}>
            {boleh ? (
              <>
                <div className="flex items-end gap-2"><div className="grow">{isian(s, n, 'label', 'Nama')}</div>{!baru(n) && tombolHapus(n, () => undefined)}</div>
                <div className="grid grid-cols-3 gap-2">
                  {KOLOM.map(([k, l]) => <div key={k}><span className="label" aria-hidden="true">{l}</span>{isian(s, n, k, l)}</div>)}
                  <div><span className="label">Volume</span><p className="num font-semibold pt-2">{volume(s) || '0'}</p></div>
                </div>
              </>
            ) : <p className="text-sm"><strong>{s.label}</strong> {KOLOM.map(([k]) => s[k]).filter(Boolean).join(' × ')} = <span className="num">{volume(s)}</span> {satuanTampil(item.satuan)}</p>}
          </li>
        ))}
      </ul>
    )
  }
  return (
    <PilihBaris urut={segmen.map((_, n) => String(n))} sebutan="segmen" label={(id) => segmen[Number(id)]?.label || `segmen ${Number(id) + 1}`}
      aksi={(id, kosongkan) => aksiAda(boleh && !proses && { label: 'Duplikat segmen', jalankan: () => { const n = Number(id); onUbah([...segmen.slice(0, n + 1), { ...segmen[n] }, ...segmen.slice(n + 1)]) } },
        boleh && !proses && { label: 'Hapus segmen', bahaya: true, jalankan: () => hapus([id], kosongkan) })}
      aksiBanyak={(ids, kosongkan) => aksiAda(boleh && !proses && { label: 'Hapus segmen', bahaya: true, jalankan: () => hapus(ids, kosongkan) })}
      salin={{ kepala: ['Segmen', ...KOLOM.map(([, l]) => l), 'Volume', 'Satuan'], baris: (id) => { const s = segmen[Number(id)]; return [s.label, ...KOLOM.map(([k]) => nilai(s[k])), volumeSegmen(keSegmen(s)), satuanTampil(item.satuan)] } }}>
      {(t) => (
        <>
          {besi}
          {segmen.length > 0 && <div className="flex justify-end">{t.tombol()}</div>}
          <div className="lembar-gulir" data-lembar="">
            <table className="tabel tabel-rupiah tabel-isian w-full text-sm" aria-label={`Ukuran ${item.uraian}`} style={{ tableLayout: 'fixed', minWidth: 620 }}>
              <thead>
                <tr>{t.kepala}<th scope="col" className="kiri" style={{ width: '28%' }}>Segmen</th>{KOLOM.map(([k, l]) => <th key={k} scope="col">{l}</th>)}<th scope="col">Volume</th>{boleh && <th scope="col" style={{ width: 48 }}><span className="sr-only">Hapus</span></th>}</tr>
              </thead>
              <tbody>
                {baris.map((s, n) => (
                  <tr key={n} {...(baru(n) ? {} : t.baris(String(n)))}>
                    {baru(n) ? t.kotakKosong : t.kotak(String(n))}
                    <td className={boleh ? 'p-1' : 'kiri'}>{boleh ? isian(s, n, 'label', 'Nama') : s.label}</td>
                    {KOLOM.map(([k, l]) => <td key={k} className={boleh ? 'p-1' : ''}>{boleh ? isian(s, n, k, l) : s[k]}</td>)}
                    <td>{volume(s)}</td>
                    {boleh && <td className="p-1">{!baru(n) && tombolHapus(n, t.kosongkan)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </PilihBaris>
  )
}
