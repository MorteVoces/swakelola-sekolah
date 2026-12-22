// Impor RAB lengkap dari file Excel tim: harga material/upah/alat per kategori dan AHSP masuk pustaka acuan baru
// (nama file/sekolah), pustaka itu jadi acuan RAB proyek, lalu sheet RAB terpilih menjadi menu RAB.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Pustaka } from '../../lib/db-types'
import { formatRupiah } from '../../lib/format'
import { buatPustaka, imporAhsp, imporSumberDaya } from './api-pustaka'
import { imporRab, simpanPengaturan } from './api-rab'
import { bacaWorkbook } from './excel-io'
import { bacaWorkbookTim, keImporRab, type HasilWorkbook } from './impor-workbook'
import { LABEL_KATEGORI } from './rab-tabel-core'

const potong = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))

export function ImporWorkbook(p: {
  proyekId: string; kantorId: string; daerah: string; tahun: number; pustaka: Pustaka[]; onSelesai: () => unknown
}) {
  const qc = useQueryClient()
  const [hasil, setHasil] = useState<HasilWorkbook | null>(null)
  const [pilih, setPilih] = useState<Set<string>>(new Set())
  const [nama, setNama] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [galat, setGalat] = useState<string | null>(null)
  const sibuk = status !== null

  async function baca(f: File | undefined) {
    if (!f) return
    setHasil(null); setGalat(null); setStatus('Membaca file… (file besar bisa 10–30 detik)')
    try {
      const h = bacaWorkbookTim(await bacaWorkbook(f))
      if (!h) { setGalat('File ini bukan format RAB tim (perlu sheet "Analisa Harga" dan "Bahan"). Pakai impor pintar di bawah untuk file RAB biasa.'); return }
      if (!h.sheetRab.length) { setGalat('Tidak ada sheet RAB berharga di file ini.'); return }
      setHasil(h)
      setPilih(new Set(h.sheetRab.filter((s) => s.dirujukRekap).map((s) => s.sheet)))
      setNama(`Excel ${h.info.namaSekolah ?? f.name.replace(/\.xlsx$/i, '')} ${h.info.tahun ?? p.tahun}`.replace(/\s+/g, ' ').trim().slice(0, 80))
    } catch (e) {
      setGalat(e instanceof Error ? `File tidak bisa dibaca: ${e.message}` : 'File tidak bisa dibaca')
    } finally {
      setStatus(null)
    }
  }

  async function impor() {
    if (!hasil || !pilih.size || !nama.trim()) return
    setGalat(null)
    let langkah = 'pustaka'
    try {
      setStatus('Menyiapkan pustaka acuan…')
      const ada = p.pustaka.find((x) => x.nama.trim().toLowerCase() === nama.trim().toLowerCase() && x.jenis === 'acuan')
      const pustakaId = ada ? ada.id : (await buatPustaka(p.kantorId, nama.trim())).id
      langkah = 'harga material dan upah'
      for (const [i, bagian] of potong(hasil.sumberDaya, 400).entries()) {
        setStatus(`Menyimpan harga material dan upah… (${i * 400 + bagian.length}/${hasil.sumberDaya.length})`)
        await imporSumberDaya(bagian, p.daerah, p.tahun, pustakaId)
      }
      langkah = 'AHSP'
      for (const [i, bagian] of potong(hasil.ahsp, 150).entries()) {
        setStatus(`Menyimpan AHSP… (${i * 150 + bagian.length}/${hasil.ahsp.length})`)
        await imporAhsp(bagian, pustakaId)
      }
      langkah = 'pengaturan RAB'
      setStatus('Memasang pustaka acuan RAB…')
      await simpanPengaturan(p.proyekId, p.daerah, p.tahun, pustakaId)
      langkah = 'RAB'
      setStatus('Menyusun RAB…')
      await imporRab(p.proyekId, keImporRab(hasil, [...pilih]))
      await qc.invalidateQueries({ predicate: (q) => ['pustaka', 'sumber_daya', 'harga_dasar', 'ahsp', 'rab'].includes(String(q.queryKey[0])) })
      setHasil(null)
      await p.onSelesai()
    } catch (e) {
      setGalat(`Gagal menyimpan ${langkah}: ${e instanceof Error ? e.message : 'coba lagi'}`)
    } finally {
      setStatus(null)
    }
  }

  const jumlah = (j: string) => hasil?.sumberDaya.filter((s) => s.jenis === j).length ?? 0
  const kategori = new Set(hasil?.sumberDaya.filter((s) => s.jenis === 'bahan' && s.kategori).map((s) => s.kategori)).size
  const alihkan = (sheet: string) => setPilih((x) => { const y = new Set(x); if (y.has(sheet)) y.delete(sheet); else y.add(sheet); return y })

  return (
    <div className="space-y-2">
      <label className="btn btn-sm cursor-pointer">
        Pilih file Excel
        <input type="file" accept=".xlsx" className="sr-only" aria-label="Pilih file Excel RAB tim" disabled={sibuk}
          onChange={(e) => { void baca(e.target.files?.[0]); e.target.value = '' }} />
      </label>
      {status && <p className="text-sm" role="status">{status}</p>}
      {galat && <p className="field-error" role="alert">{galat}</p>}
      {hasil && (
        <section className="grup-form space-y-3" aria-label="Pratinjau impor Excel tim">
          <ul className="text-sm space-y-1">
            <li>Material dan Upah: {jumlah('bahan')} material dalam {kategori} kategori, {jumlah('upah')} upah, {jumlah('alat')} alat · harga untuk {p.daerah} {p.tahun}</li>
            <li>AHSP: {hasil.ahsp.length} analisa{hasil.ahsp.some((a) => a.overhead_persen > 0) ? ` (${hasil.ahsp.filter((a) => a.overhead_persen > 0).length} dengan overhead + profit)` : ''}</li>
          </ul>
          <div>
            <label className="label" htmlFor="iw-nama">Nama pustaka acuan baru</label>
            <input id="iw-nama" className="input" value={nama} maxLength={80} disabled={sibuk} onChange={(e) => setNama(e.target.value)} />
            <p className="form-ket">Harga dan AHSP dari file disimpan di pustaka ini lalu dipakai sebagai acuan RAB proyek. Nama yang sudah ada diperbarui.</p>
          </div>
          <fieldset className="space-y-1">
            <legend className="label">Sheet RAB yang diimpor (satu sheet = satu menu)</legend>
            {hasil.sheetRab.map((s) => (
              <label key={s.sheet} className="flex items-start gap-2 text-sm list-row cursor-pointer">
                <input type="checkbox" className="mt-1" checked={pilih.has(s.sheet)} disabled={sibuk} onChange={() => alihkan(s.sheet)}
                  aria-label={`${s.menu.nama} · ${s.sheet}`} />
                <span className="grow">
                  <span className="font-semibold">{LABEL_KATEGORI[s.menu.kategori]} · {s.menu.nama} ({s.menu.jumlah} {s.menu.satuan.toLowerCase()})</span>
                  <span className="block text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Sheet {s.sheet} · {s.item.length} item ({s.item.filter((i) => i.kode_ahsp).length} memakai analisa) · total Excel <span className="num">{formatRupiah(Number(s.total))}</span>
                  </span>
                </span>
                {s.dirujukRekap && <span className="badge ok">Dirujuk rekap</span>}
              </label>
            ))}
          </fieldset>
          {hasil.peringatan.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer">{hasil.peringatan.length} catatan impor (harga yang beda, baris yang dilewati)</summary>
              <ul className="list-disc pl-5 mt-1 space-y-0.5">{hasil.peringatan.slice(0, 80).map((x, i) => <li key={i}>{x}</li>)}</ul>
              {hasil.peringatan.length > 80 && <p className="form-ket">… dan {hasil.peringatan.length - 80} catatan lain.</p>}
            </details>
          )}
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn" disabled={sibuk} onClick={() => setHasil(null)}>Batal</button>
            <button type="button" className="btn btn-primary" disabled={sibuk || !pilih.size || !nama.trim()} onClick={() => void impor()}>Impor ke RAB</button>
          </div>
        </section>
      )}
    </div>
  )
}
