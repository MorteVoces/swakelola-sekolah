// Isian komponen formulir kerusakan: tabel seperti Excel di laptop, satu komponen per layar di HP.
import { useEffect, useState, type KeyboardEvent } from 'react'
import { bacaAngka } from '../../lib/angka-ketik'
import { gantiCaraIsi, hitungForm, KELAS_FORM, KOMPONEN_FORM, persen, satuanIsian, sisanyaTidakRusak, TEKS_KESELAMATAN, teksPeriksa, type HasilKomponen, type IsianForm, type IsianKomponen, type KodeKomponen } from './form-kerusakan-core'

interface Props { isian: IsianForm; ubah: (kode: KodeKomponen, i: IsianKomponen) => void; dis: boolean; luas?: number }

const des = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 4, useGrouping: false })
const dua = (n: number) => n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Angka yang bisa kosong. Teks yang sedang diketik dibiarkan; ikut berubah hanya bila nilainya berubah dari luar. */
export function InputAngka({ nilai, ubah, label, dis, id, className = 'input num', akhiran, pos }: {
  nilai?: number; ubah: (n: number | undefined) => void; label?: string; dis?: boolean; id?: string; className?: string; akhiran?: string
  /** "baris-kolom" di tabel: Enter dan panah atas/bawah berpindah baris. */
  pos?: [number, number]
}) {
  const [teks, setTeks] = useState(nilai ? des(nilai) : '')
  const b = bacaAngka(teks)
  const salah = b.salah || (b.nilai ?? 0) < 0
  useEffect(() => { setTeks((t) => ((bacaAngka(t).nilai ?? 0) === (nilai ?? 0) ? t : nilai ? des(nilai) : '')) }, [nilai])
  const pindah = (e: KeyboardEvent<HTMLInputElement>) => {
    const arah = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!pos || !arah) return
    e.preventDefault()
    const tabel = e.currentTarget.closest('table')
    for (let r = pos[0] + arah; r >= 0 && r < KOMPONEN_FORM.length; r += arah) {
      const el = tabel?.querySelector<HTMLInputElement>(`[data-pos="${r}-${pos[1]}"]`)
      if (el) { el.focus(); el.select(); return }
    }
  }
  return (
    <span className={akhiran ? 'isian-akhiran' : undefined}>
      <input id={id} className={className} inputMode="decimal" autoComplete="off" aria-label={label} aria-invalid={salah || undefined} disabled={dis} value={teks} data-pos={pos?.join('-')}
        onKeyDown={pindah} onChange={(e) => { setTeks(e.target.value); const x = bacaAngka(e.target.value); ubah(x.salah ? undefined : x.nilai ?? undefined) }} />
      {akhiran && <span aria-hidden="true">{akhiran}</span>}
    </span>
  )
}

function gantiKelas(i: IsianKomponen, n: number, v: number | undefined): IsianKomponen {
  const kelas = KELAS_FORM.map((_, j) => i.kelas?.[j] ?? 0)
  kelas[n] = v ?? 0
  return { ...i, kelas }
}
const nadaPeriksa = (k: HasilKomponen) => (k.periksa === 'pas' ? 'ok' : k.periksa === 'lebih' ? 'bad' : 'warn')
const bisaSisa = (k: HasilKomponen) => !k.def.pilihan && (k.periksa === 'kurang' || k.periksa === 'kosong')

function PilihSatuanPersen({ k, ubah, dis, luas }: { k: HasilKomponen; dis: boolean; luas?: number; ubah: (i: IsianKomponen) => void }) {
  return (
    <select className="input input-rapat" aria-label={`Cara isi ${k.def.nama}`} disabled={dis} value={k.isian.m2 ? 'm2' : '%'} onChange={(e) => ubah(gantiCaraIsi(k.isian, e.target.value === 'm2', luas))}>
      <option value="%">%</option><option value="m2">m²</option>
    </select>
  )
}

export function TabelKerusakan({ isian, ubah, dis, luas }: Props) {
  const h = hitungForm(isian)
  // Di laptop biasa tujuh kolom hitungan mendorong hasilnya keluar layar, jadi baru tampil bila diminta.
  const [rinci, setRinci] = useState(() => window.innerWidth >= 1700)
  return (
    <div className="space-y-2">
      <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={rinci} onChange={(e) => setRinci(e.target.checked)} /> Tampilkan kolom perhitungan</label>
      <div className="lembar-gulir">
        <table className="tabel tabel-kerusakan" aria-label="Penilaian kerusakan komponen">
          <thead>
            <tr>
              <th rowSpan={3}>No</th><th rowSpan={3}>Sistem</th><th rowSpan={3} className="kolom-komponen">Komponen</th><th rowSpan={3}>Satuan</th><th rowSpan={3}>Volume seluruh komponen</th>
              <th colSpan={8}>Tahap 2: volume kerusakan menurut tingkatnya</th>
              <th rowSpan={3} className="kolom-aman">Tahap 1: dampak terhadap keselamatan</th>
              <th colSpan={rinci ? 8 : 1}>Perhitungan</th>
              <th rowSpan={3}>Bobot</th><th rowSpan={3}>Tingkat kerusakan</th>
            </tr>
            <tr>{KELAS_FORM.map((x) => <th key={x.label}>{x.label}</th>)}<th rowSpan={2} className="kolom-ket">Keterangan</th>
              {rinci && KELAS_FORM.map((x, n) => <th key={x.label}>{n + 1}</th>)}<th rowSpan={2}>Total</th></tr>
            <tr>{KELAS_FORM.map((x, n) => <th key={x.label}>{n + 1}</th>)}{rinci && KELAS_FORM.map((x) => <th key={x.label}>{dua(x.faktor)}</th>)}</tr>
          </thead>
          <tbody>
            {h.komponen.map((k, r) => {
              const d = k.def
              const i = k.isian
              const simpan = (x: IsianKomponen) => ubah(d.kode, x)
              const awalSistem = r === 0 || h.komponen[r - 1].def.sistem !== d.sistem
              const banyak = KOMPONEN_FORM.filter((x) => x.sistem === d.sistem).length
              const kali = d.satuan === '%' ? 100 : 1
              return (
                <tr key={d.kode}>
                  {awalSistem && <><td rowSpan={banyak} className="tengah">{['Struktur', 'Arsitektur', 'Utilitas'].indexOf(d.sistem) + 1}</td><td rowSpan={banyak}>{d.sistem}</td></>}
                  <th scope="row" className="kolom-komponen">{d.nama}</th>
                  <td className="tengah">{d.satuan === '%' ? <PilihSatuanPersen k={k} ubah={simpan} dis={dis} luas={luas} /> : d.satuan}</td>
                  {d.pilihan ? <td /> : d.satuan === '%' && !i.m2 ? <td className="tengah">100%</td>
                    : <td className="sel-kuning"><InputAngka label={`Volume ${d.nama}`} className="sel-ketik" dis={dis} nilai={i.volume} pos={[r, 0]} ubah={(volume) => simpan({ ...i, volume })} /></td>}
                  {d.pilihan ? (
                    <td colSpan={8} className="sel-kuning">
                      <select className="sel-ketik sel-kalimat" aria-label={`Kondisi ${d.nama}`} disabled={dis} value={i.pilihan ?? ''} onChange={(e) => simpan({ pilihan: e.target.value === '' ? undefined : Number(e.target.value) })}>
                        <option value="">Pilih kondisi</option>
                        {d.pilihan.map((t, n) => <option key={n} value={n}>{t}</option>)}
                      </select>
                    </td>
                  ) : <>
                    {KELAS_FORM.map((x, n) => (
                      <td key={x.label} className="sel-kuning"><InputAngka label={`${x.label} ${d.nama}`} className="sel-ketik" dis={dis} nilai={i.kelas?.[n]} pos={[r, n + 1]} akhiran={d.satuan === '%' && !i.m2 && i.kelas?.[n] ? '%' : undefined} ubah={(v) => simpan(gantiKelas(i, n, v))} /></td>
                    ))}
                    <td className="tengah kolom-ket"><span className={`teks-${nadaPeriksa(k)}`}>{teksPeriksa(k)}</span>
                      {!dis && bisaSisa(k) && <button type="button" className="btn btn-sm btn-ghost" aria-label={`Sisanya tidak rusak: ${d.nama}`} onClick={() => simpan(sisanyaTidakRusak(d, i))}>Sisanya tidak rusak</button>}</td>
                  </>}
                  <td className={`kolom-aman${k.keselamatan === 'membahayakan' ? ' teks-bad' : ''}`}>{k.keselamatan ? TEKS_KESELAMATAN[k.keselamatan] : ''}</td>
                  {rinci && (d.pilihan ? <td colSpan={7} className="sel-hitung" /> : KELAS_FORM.map((x, n) => <td key={x.label} className="num sel-hitung">{k.bagian[n] ? dua(k.bagian[n] * x.faktor * kali) : ''}</td>))}
                  <td className="num sel-hitung" data-testid={`tingkat-${d.kode}`}><strong>{persen(k.tingkat, 0, 0)}</strong></td>
                  <td className="num sel-hitung">{persen(d.bobot / 100, 2)}</td>
                  <td className="num sel-hitung">{persen(k.sumbangan, 2)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot><tr className="baris-total"><th colSpan={rinci ? 23 : 16} className="kanan">Total nilai kerusakan</th><th className="num">{persen(h.total, 2)}</th></tr></tfoot>
        </table>
      </div>
    </div>
  )
}

export function LangkahKerusakan({ isian, ubah, dis, luas }: Props) {
  const h = hitungForm(isian)
  const [n, setN] = useState(() => Math.max(0, h.komponen.findIndex((k) => k.periksa !== 'pas')))
  const k = h.komponen[n]
  const d = k.def
  const i = k.isian
  const simpan = (x: IsianKomponen) => ubah(d.kode, x)
  const s = satuanIsian(d, i)
  return (
    <div className="space-y-3">
      <div>
        <label className="label" htmlFor="langkah-komponen">Komponen {n + 1} dari {KOMPONEN_FORM.length}</label>
        <select id="langkah-komponen" className="input" value={n} onChange={(e) => setN(Number(e.target.value))}>
          {h.komponen.map((x, j) => <option key={x.def.kode} value={j}>{j + 1}. {x.def.nama} ({x.periksa === 'pas' ? `selesai, rusak ${persen(x.tingkat, 0, 0)}` : teksPeriksa(x).toLowerCase()})</option>)}
        </select>
      </div>
      <fieldset key={d.kode} className="space-y-3" disabled={dis}>
        <legend className="font-semibold">{d.nama}</legend>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{d.sistem}, bobot {persen(d.bobot / 100)}</p>
        {d.pilihan ? (
          <div className="space-y-2" role="radiogroup" aria-label={`Kondisi ${d.nama}`}>
            {d.pilihan.map((t, j) => (
              <label key={j} className={`pilihan-kondisi${i.pilihan === j ? ' is-active' : ''}`}>
                <input type="radio" name={`kondisi-${d.kode}`} checked={i.pilihan === j} onChange={() => simpan({ pilihan: j })} />
                <span>{t}</span>
              </label>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              {d.satuan === '%' && <div><span className="label">Diisi dalam</span><PilihSatuanPersen k={k} ubah={simpan} dis={dis} luas={luas} /></div>}
              {(d.satuan !== '%' || i.m2) && <div><label className="label" htmlFor="langkah-volume">Volume seluruhnya ({s})</label>
                <InputAngka id="langkah-volume" nilai={i.volume} ubah={(volume) => simpan({ ...i, volume })} /></div>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {KELAS_FORM.map((x, j) => (
                <div key={x.label}><label className="label" htmlFor={`langkah-${j}`}>{x.label} ({s})</label>
                  <InputAngka id={`langkah-${j}`} nilai={i.kelas?.[j]} ubah={(v) => simpan(gantiKelas(i, j, v))} /></div>
              ))}
            </div>
            {!dis && bisaSisa(k) && <button type="button" className="btn w-full" onClick={() => simpan(sisanyaTidakRusak(d, i))}>Sisanya tidak rusak</button>}
          </>
        )}
      </fieldset>
      <div className="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
        <span className={`badge ${nadaPeriksa(k)}`}>{teksPeriksa(k)}</span>
        <span>Rusak <strong className="num">{persen(k.tingkat, 0, 0)}</strong></span>
        {k.keselamatan && <span className={k.keselamatan === 'membahayakan' ? 'teks-bad' : undefined}>{TEKS_KESELAMATAN[k.keselamatan]}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn" disabled={n === 0} onClick={() => setN(n - 1)}>Sebelumnya</button>
        <button type="button" className="btn btn-primary" disabled={n === KOMPONEN_FORM.length - 1} onClick={() => setN(n + 1)}>Berikutnya</button>
      </div>
    </div>
  )
}
