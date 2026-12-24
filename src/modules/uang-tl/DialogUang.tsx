// Catat atau ubah satu uang masuk/keluar Team Leader.
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Dialog } from '../../layout/Dialog'
import { InputRupiah } from '../../layout/InputRupiah'
import { tanya } from '../../layout/Tanya'
import type { Proyek } from '../../lib/db-types'
import { usePenjagaKeluar } from '../../lib/penjaga-keluar'
import { hariIniIso } from '../pengawasan/ringkas'
import { simpanUang } from './api-uang-tl'
import { LABEL_JENIS_UANG, periksaUang, type FormUang, type GalatUang, type JenisUang, type UangTl } from './uang-tl-core'

function Isian({ id, label, galat, children }: { id: string; label: string; galat?: string; children: ReactNode }) {
  return <div><label className="label" htmlFor={id}>{label}</label>{children}{galat && <p id={`${id}-galat`} className="field-error" role="alert">{galat}</p>}</div>
}

export function DialogUang({ proyek, lama, proyekAwal, onTutup, onSimpan }: { proyek: Proyek[]; lama: UangTl | null; proyekAwal: string; onTutup: () => void; onSimpan: () => Promise<unknown> }) {
  const id = useId()
  const [awal] = useState<FormUang>(() => lama
    ? { proyek_id: lama.proyek_id, tanggal: lama.tanggal, jenis: lama.jenis, nominal: String(lama.nominal), uraian: lama.uraian, pihak: lama.pihak }
    : { proyek_id: proyekAwal || (proyek.length === 1 ? proyek[0].id : ''), tanggal: hariIniIso(), jenis: 'keluar', nominal: '', uraian: '', pihak: '' })
  const [f, setF] = useState(awal)
  const [bukti, setBukti] = useState<File | null | undefined>(undefined)
  const [galat, setGalat] = useState<GalatUang>({})
  const [gagal, setGagal] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  const kotor = bukti !== undefined || (Object.keys(awal) as (keyof FormUang)[]).some((k) => f[k] !== awal[k])
  usePenjagaKeluar(kotor)
  const isi = (x: Partial<FormUang>) => { setF((s) => ({ ...s, ...x })); setGalat((g) => ({ ...g, ...Object.fromEntries(Object.keys(x).map((k) => [k, undefined])) })) }
  const tutup = async () => { if (!proses && (!kotor || await tanya('Tutup tanpa menyimpan?', { ya: 'Tutup' }))) onTutup() }
  const kena = (k: keyof FormUang) => ({ id: `${id}-${k}`, 'aria-invalid': !!galat[k] || undefined, 'aria-describedby': galat[k] ? `${id}-${k}-galat` : undefined })

  async function kirim(e: FormEvent) {
    e.preventDefault()
    const h = periksaUang(f)
    setGalat(h.galat); setGagal(null)
    if (!h.isi) return
    setProses(true)
    try { await simpanUang(h.isi, lama, bukti); await onSimpan(); onTutup() }
    catch (err) { setGagal(err instanceof Error ? err.message : 'Gagal menyimpan') }
    finally { setProses(false) }
  }
  const namaBukti = bukti ? bukti.name : bukti === undefined ? lama?.bukti_nama : ''
  return (
    <Dialog judul={lama ? 'Ubah catatan uang' : 'Catat uang'} lebar="max-w-lg" onTutup={() => void tutup()}>
      <form className="space-y-3" noValidate onSubmit={(e) => void kirim(e)}>
        <fieldset>
          <legend className="label">Jenis</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['masuk', 'keluar'] as JenisUang[]).map((j) => (
              <label key={j} className={`seg-btn justify-center cursor-pointer${f.jenis === j ? ' is-active' : ''}`}>
                <input type="radio" name={`${id}-jenis`} className="sr-only" checked={f.jenis === j} onChange={() => isi({ jenis: j })} />{LABEL_JENIS_UANG[j]}
              </label>
            ))}
          </div>
        </fieldset>
        <Isian id={`${id}-proyek_id`} label="Proyek" galat={galat.proyek_id}>
          <select {...kena('proyek_id')} className="input" value={f.proyek_id} onChange={(e) => isi({ proyek_id: e.target.value })}>
            <option value="">Pilih proyek</option>
            {proyek.map((p) => <option key={p.id} value={p.id}>{p.nama_sekolah}</option>)}
          </select>
        </Isian>
        <div className="grid gap-3 sm:grid-cols-2">
          <Isian id={`${id}-nominal`} label="Nominal (Rp)" galat={galat.nominal}><InputRupiah {...kena('nominal')} value={f.nominal} onChange={(e) => isi({ nominal: e.target.value })} /></Isian>
          <Isian id={`${id}-tanggal`} label="Tanggal" galat={galat.tanggal}><input {...kena('tanggal')} type="date" className="input" value={f.tanggal} onChange={(e) => isi({ tanggal: e.target.value })} /></Isian>
        </div>
        <Isian id={`${id}-uraian`} label="Keterangan" galat={galat.uraian}><input {...kena('uraian')} className="input" maxLength={300} value={f.uraian} onChange={(e) => isi({ uraian: e.target.value })} /></Isian>
        <Isian id={`${id}-pihak`} label={f.jenis === 'masuk' ? 'Diterima dari (boleh kosong)' : 'Diberikan kepada (boleh kosong)'}><input {...kena('pihak')} className="input" maxLength={120} value={f.pihak} onChange={(e) => isi({ pihak: e.target.value })} /></Isian>
        <Isian id={`${id}-bukti`} label="Foto bukti (boleh kosong)">
          <input id={`${id}-bukti`} type="file" accept="image/*,application/pdf" className="input" onChange={(e) => { const b = e.target.files?.[0]; if (b) setBukti(b) }} />
          {namaBukti && !bukti && <p className="form-ket mt-1 flex flex-wrap items-center gap-2"><span style={{ overflowWrap: 'anywhere' }}>Tersimpan: {namaBukti}</span><button type="button" className="btn btn-sm btn-ghost" onClick={() => setBukti(null)}>Lepas bukti</button></p>}
        </Isian>
        {gagal && <p className="field-error" role="alert">{gagal}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" disabled={proses} onClick={() => void tutup()}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={proses}>{proses ? 'Menyimpan…' : 'Simpan'}</button>
        </div>
      </form>
    </Dialog>
  )
}
