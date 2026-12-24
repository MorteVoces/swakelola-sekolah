// Satu formulir penilaian kerusakan (satu lantai satu bangunan): identitas, isian komponen, hasil, dan sketsa denah. Tersimpan otomatis.
import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { StatusSimpanOtomatis } from '../../layout/StatusSimpan'
import { useLayarHp } from '../../layout/useLayarHp'
import type { Proyek, RabMenu } from '../../lib/db-types'
import { useSimpanOtomatis } from '../../lib/useSimpanOtomatis'
import { useUrlBerkas } from '../proyek/api-berkas'
import { kunciForm, simpanFormKerusakan, unggahSketsa, type IdentitasForm, type NilaiForm } from './api-form-kerusakan'
import { alasanKesimpulan, hitungForm, kejanggalan, KOMPONEN_FORM, persen, TEKS_KESELAMATAN, validasiForm, type HasilForm } from './form-kerusakan-core'
import { InputAngka, LangkahKerusakan, TabelKerusakan } from './IsianKerusakan'

export interface SumberSalin { id: string; label: string; nilai: NilaiForm }

export function FormKerusakan({ proyek, menu, lantai, awal, boleh, salin }: {
  proyek: Proyek; menu: RabMenu; lantai: number; awal: NilaiForm; boleh: boolean; salin: SumberSalin[]
}) {
  const qc = useQueryClient()
  const hp = useLayarHp()
  const [v, setV] = useState<NilaiForm>(awal)
  const h = hitungForm(v.isian)
  const galat = [...validasiForm(v.isian), ...(v.tanggal_survei ? [] : ['Tanggal survei wajib diisi.'])]
  const label = `Form ${menu.nama} lantai ${lantai}`
  const otomatis = useSimpanOtomatis({
    nilai: v, valid: galat.length === 0, label, pulihkan: setV,
    simpan: async (x) => {
      await simpanFormKerusakan({ proyek_id: proyek.id, menu_id: menu.id, lantai }, x)
      await qc.invalidateQueries({ queryKey: kunciForm(proyek.id) })
    },
  })
  const ubahId = (x: Partial<IdentitasForm>) => setV((s) => ({ ...s, identitas: { ...s.identitas, ...x } }))
  const dis = !boleh
  const idn = v.identitas
  const Isian = hp ? LangkahKerusakan : TabelKerusakan
  const teks = (k: 'nama_bangunan' | 'nup' | 'koordinat' | 'petugas', l: string) => (
    <div><label className="label" htmlFor={`fk-${k}`}>{l}</label>
      <input id={`fk-${k}`} className="input" disabled={dis} value={idn[k] ?? ''} onChange={(e) => ubahId({ [k]: e.target.value })} /></div>
  )
  return (
    <article className="space-y-4" aria-label={label}>
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold mr-auto">{menu.nama}, lantai {lantai}</h2>
          {boleh && <StatusSimpanOtomatis status={otomatis.status} pesan={otomatis.pesan} />}
        </div>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {[proyek.nama_sekolah, `NPSN ${proyek.npsn}`, proyek.alamat, proyek.kabupaten, proyek.provinsi].filter(Boolean).join(', ')}. <Link className="underline" to={`/proyek/${proyek.id}/info`}>Ubah di Data sekolah</Link>
        </p>
        <details open={!hp}>
        <summary className={hp ? 'text-sm font-semibold' : 'sr-only'}>Data bangunan dan survei</summary>
        <div className="grid gap-3 mt-3 sm:grid-cols-2 lg:grid-cols-4">
          {teks('nama_bangunan', 'Nama bangunan')}
          {teks('nup', 'NUP (no. urut perolehan)')}
          {teks('koordinat', 'Koordinat')}
          <div><label className="label" htmlFor="fk-tanggal">Tanggal survei</label>
            <input id="fk-tanggal" type="date" className="input" disabled={dis} value={v.tanggal_survei} onChange={(e) => setV({ ...v, tanggal_survei: e.target.value })} /></div>
          <div><label className="label" htmlFor="fk-luas">Luas bangunan (m²)</label><InputAngka id="fk-luas" dis={dis} nilai={idn.luas} ubah={(luas) => ubahId({ luas })} /></div>
          <div><label className="label" htmlFor="fk-lantai">Jumlah lantai</label><InputAngka id="fk-lantai" dis={dis} nilai={idn.jumlah_lantai} ubah={(jumlah_lantai) => ubahId({ jumlah_lantai })} /></div>
          {teks('petugas', 'Petugas survei')}
          {boleh && salin.length > 0 && (
            <div><label className="label" htmlFor="fk-salin">Salin isian komponen dari</label>
              <select id="fk-salin" className="input" value="" onChange={(e) => { const s = salin.find((x) => x.id === e.target.value); if (s) setV({ ...v, isian: s.nilai.isian }) }}>
                <option value="">Pilih form</option>{salin.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select></div>
          )}
        </div>
        </details>
      </div>
      <Hasil h={h} />
      <div className="card">
        <Isian isian={v.isian} dis={dis} luas={idn.luas} ubah={(kode, i) => setV((s) => ({ ...s, isian: { ...s.isian, [kode]: i } }))} />
        {galat.length > 0 && <ul className="field-error" role="alert">{galat.map((g) => <li key={g}>{g}</li>)}</ul>}
      </div>
      <Sketsa proyekId={proyek.id} path={v.sketsa_path} boleh={boleh} ubah={(sketsa_path) => setV((s) => ({ ...s, sketsa_path }))} />
    </article>
  )
}

function Hasil({ h }: { h: HasilForm }) {
  const janggal = kejanggalan(h)
  const nada = h.kesimpulan === 'Rusak berat' ? 'bad' : h.kesimpulan === 'Rusak sedang' ? 'warn' : 'ok'
  return (
    <section className="card space-y-2" aria-label="Hasil penilaian">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">Kesimpulan</h3>
        {h.kesimpulan ? <span className={`badge ${nada}`}>{h.kesimpulan}</span> : <span className="badge">Belum lengkap</span>}
        <span className="text-sm num ml-auto">{KOMPONEN_FORM.length - h.belum.length} dari {KOMPONEN_FORM.length} komponen, nilai {h.kesimpulan ? '' : 'sementara '}<strong>{persen(h.total, 2)}</strong></span>
      </div>
      {h.kesimpulan ? <ul className="text-sm">{alasanKesimpulan(h).map((x) => <li key={x}>{x}</li>)}</ul>
        : <p className="text-sm">Kesimpulan keluar setelah semua komponen terisi. Belum: {h.belum.map((k) => k.def.nama).join(', ')}.</p>}
      {!h.kesimpulan && h.keselamatan === 'membahayakan' && <p className="text-sm">{TEKS_KESELAMATAN.membahayakan}: hasil akhirnya akan rusak berat.</p>}
      {janggal.length > 0 && <ul className="text-sm catatan-janggal" role="status" aria-label="Perlu diperiksa lagi">{janggal.map((x) => <li key={x}>{x}</li>)}</ul>}
    </section>
  )
}

function Sketsa({ proyekId, path, boleh, ubah }: { proyekId: string; path: string | null; boleh: boolean; ubah: (p: string | null) => void }) {
  const q = useUrlBerkas(path)
  const berkas = useRef<HTMLInputElement>(null)
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  // Berkas lama tidak dibuang saat diganti, supaya Urungkan tetap bisa membukanya.
  async function unggah(f: File) {
    setProses(true); setGalat(null)
    try {
      ubah(await unggahSketsa(proyekId, f))
    } catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal mengunggah sketsa') } finally { setProses(false) }
  }
  return (
    <section className="card space-y-2" aria-label="Sketsa denah bangunan">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold mr-auto">Sketsa denah bangunan</h3>
        {boleh && <>
          <input ref={berkas} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Berkas sketsa denah" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void unggah(f) }} />
          <button type="button" className="btn btn-sm" disabled={proses} onClick={() => berkas.current?.click()}>{proses ? 'Mengunggah…' : path ? 'Ganti sketsa' : 'Unggah sketsa'}</button>
          {path && <button type="button" className="btn btn-sm btn-ghost" disabled={proses} onClick={() => ubah(null)}>Lepas</button>}
        </>}
      </div>
      {path ? q.data ? <img src={q.data} alt="Sketsa denah bangunan" className="sketsa-denah" /> : <p className="text-sm">{q.isError ? 'Sketsa tidak bisa dimuat.' : 'Memuat sketsa…'}</p>
        : <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada sketsa. Bisa foto gambar tangan atau gambar denah; tanpa sketsa kotaknya dicetak kosong.</p>}
      {galat && <p className="field-error" role="alert">{galat}</p>}
    </section>
  )
}
