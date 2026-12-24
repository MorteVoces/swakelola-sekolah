import { useParams } from 'react-router-dom'
import { GalatMuat } from '../../layout/GalatMuat'
import type { PejabatProyek, Proyek } from '../../lib/db-types'
import { angkaRupiah, satuanTampil } from '../../lib/format'
import { terbilang } from '../../lib/terbilang'
import { hitungRab, kebutuhanSumberDaya } from '../ahsp-rab/ahsp-core'
import type { DataRab } from '../ahsp-rab/api-rab'
import { useRab } from '../ahsp-rab/api-rab'
import { formatDes, formatDesTetap } from '../ahsp-rab/desimal'
import { JUDUL_JENIS, kelompokKebutuhan } from '../ahsp-rab/HalamanKebutuhan'
import { LABEL_KATEGORI } from '../ahsp-rab/rab-tabel-core'
import { susunBerjenjang } from '../ahsp-rab/rab-tabel-core'
import { keBarisRab } from '../ahsp-rab/rab-data'
import { analisaTerpakai, HURUF_JENIS, LABEL_JENIS_ANALISA } from '../ahsp-rab/analisa-core'
import { segmenPerItem, useBackup, type SegmenDb } from '../cco/api-backup'
import { barisDariSegmen, hitungBaris, perluNama, teksBaris, volumeBackup } from '../cco/backup-core'
import { hitungTkdn, type NilaiTkdn } from '../ahsp-rab/tkdn-core'
import { useAhsp } from '../ahsp-rab/api-pustaka'
import { useProyek } from '../proyek/api'
import { BlokTandaTangan } from './BlokTandaTangan'
import { HalamanA4 } from './HalamanA4'
import { KopSekolah } from './KopSekolah'
import { JudulDok } from './TeksUbah'
import { namaFileDokumen } from './nama-file'

const rp = angkaRupiah
const formatAngka = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 4 })
const TTD = [
  { judul: 'Ketua P2SP', peran: 'ketua_p2sp' as const },
  { judul: 'Kepala Sekolah', peran: 'kepala_sekolah' as const },
]

function Kepala({ proyek, judul }: { proyek: Proyek; judul: string }) {
  return (
    <>
      <KopSekolah proyek={proyek} />
      <JudulDok teks={judul} />
      {proyek.status_rab === 'draf' && <p className="dok-draf">DRAF</p>}
    </>
  )
}

export function CetakRabIsi({ proyek, pejabat, data, kodeAhsp, backup }: {
  proyek: Proyek; pejabat: PejabatProyek[]; data: DataRab
  /** ahsp_id → kode untuk judul analisa */
  kodeAhsp?: Map<string, string>
  /** segmen backup volume (yang jenis rencana dicetak) */
  backup?: SegmenDb[]
}) {
  const baris = keBarisRab(data.item, data.komponen)
  const hasil = hitungRab(baris)
  const hasilPer = new Map(hasil.baris.map((h) => [h.id, h]))
  const barisPer = new Map(baris.map((b) => [b.id, b]))
  const hierarki = susunBerjenjang(data.menu, data.item)
  const analisa = analisaTerpakai(data.item, data.komponen)
  const rencana = segmenPerItem(backup ?? [], 'rencana')
  const itemBackup = [...data.item].sort((a, b) => a.urutan - b.urutan).filter((i) => (rencana.get(i.id) ?? []).length)
  const tkdn = data.pengaturan?.tkdn_aktif ? hitungTkdn(baris, hasil) : null
  const kepalaTkdn = tkdn && <><th>TKDN (%)</th><th>Jumlah TKDN (Rp)</th></>
  const selTkdn = (t: NilaiTkdn | undefined) => tkdn && <><td className="dok-tengah">{t?.persen == null ? '' : formatDesTetap(t.persen, 2, 2)}</td><td className="num">{t?.nilai == null ? '' : rp(t.nilai)}</td></>
  const huruf = (i: number) => String.fromCharCode(65 + (i % 26))
  return (
    <div>
      <Kepala proyek={proyek} judul="REKAPITULASI RENCANA ANGGARAN BIAYA" />
      <table className="dok-tabel">
        <thead><tr><th>No</th><th>Uraian Pekerjaan</th><th>Jumlah Harga (Rp)</th>{kepalaTkdn}</tr></thead>
        <tbody>
          {hierarki.map((h, i) => (
            <tr key={h.menu.id}><td className="dok-tengah">{huruf(i)}</td><td>{LABEL_KATEGORI[h.menu.kategori]} · {h.menu.nama} ({h.menu.jumlah} {h.menu.satuan})</td><td className="num">{rp(hasil.perMenu[h.menu.id] ?? 0n)}</td>{selTkdn(tkdn?.perMenu.get(h.menu.id))}</tr>
          ))}
          <tr className="dok-total"><td colSpan={2}>TOTAL</td><td className="num">{rp(hasil.total)}</td>{selTkdn(tkdn?.total)}</tr>
        </tbody>
      </table>
      {!!tkdn?.total.kurang.length && <p className="dok-terbilang">Catatan: sebagian TKDN belum diisi, nilainya belum lengkap.</p>}

      <div style={{ breakBefore: 'page' }}>
        <JudulDok kunci="judul-rab" teks="RENCANA ANGGARAN BIAYA" />
        <table className="dok-tabel">
          <thead>
            <tr><th>No</th><th>Uraian Pekerjaan</th><th>Satuan</th><th>Volume</th><th>Harga Satuan (Rp)</th><th>Jumlah Harga (Rp)</th>{kepalaTkdn}</tr>
          </thead>
          <tbody>
            {hierarki.map((h, i) => [
              <tr key={h.menu.id} className="dok-grup"><td className="dok-tengah">{huruf(i)}</td><td colSpan={tkdn ? 7 : 5}>{LABEL_KATEGORI[h.menu.kategori]} · {h.menu.nama} ({h.menu.jumlah} {h.menu.satuan})</td></tr>,
              ...h.grup.flatMap((g) => [
                ...g.kepala.map((k) => (
                  <tr key={`${h.menu.id}-${k.jalur}`} className="dok-subgrup"><td className="dok-tengah">{k.nomor}</td>
                    <td colSpan={4} style={k.tingkat > 1 ? { paddingLeft: `${(k.tingkat - 1) * 4}mm`, fontWeight: 500 } : undefined}>{k.nama}</td>
                    <td className="num">{rp(k.anggota.reduce((s, x) => s + (hasilPer.get(x.id)?.jumlah ?? 0n), 0n))}</td>{tkdn && <><td /><td /></>}</tr>
                )),
                ...g.item.map((it, n) => {
                  const b = barisPer.get(it.id)!
                  const hh = hasilPer.get(it.id)!
                  return (
                    <tr key={it.id}>
                      <td className="dok-tengah">{n + 1}</td><td>{b.uraian}</td><td className="dok-tengah">{satuanTampil(b.satuan)}</td>
                      <td className="dok-tengah">{formatDesTetap(b.volume)}</td><td className="dok-tengah">{rp(hh.hargaSatuan)}</td><td className="num">{rp(hh.jumlah)}</td>{selTkdn(tkdn?.item.get(it.id))}
                    </tr>
                  )
                }),
              ]),
              <tr key={`${h.menu.id}-sub`} className="dok-sub"><td colSpan={5}>Subtotal {h.menu.nama}</td><td className="num">{rp(hasil.perMenu[h.menu.id] ?? 0n)}</td>{selTkdn(tkdn?.perMenu.get(h.menu.id))}</tr>,
            ])}
            <tr className="dok-total"><td colSpan={5}>TOTAL</td><td className="num" data-testid="cetak-total">{rp(hasil.total)}</td>{selTkdn(tkdn?.total)}</tr>
          </tbody>
        </table>
        <div className="dok-penutup">
          <p className="dok-terbilang">Terbilang: <em>{terbilang(Number(hasil.total))}</em></p>
          {!hasil.lengkap && <p className="dok-terbilang">Catatan: sebagian harga dasar belum ada, total belum lengkap.</p>}
          <BlokTandaTangan kolom={TTD} pejabat={pejabat} lokasi={proyek.kabupaten ?? undefined} />
        </div>
      </div>

      {analisa.length > 0 && (
        <div style={{ breakBefore: 'page' }}>
          <JudulDok kunci="judul-analisa" teks="ANALISA HARGA SATUAN PEKERJAAN" />
          {analisa.map((a, n) => (
            <div key={a.ahsp_id} style={{ breakInside: 'avoid', marginBottom: '5mm' }}>
              <p className="dok-subjudul">{n + 1}. {kodeAhsp?.get(a.ahsp_id) ? `[${kodeAhsp.get(a.ahsp_id)}] - ` : ''}{a.uraian} ({satuanTampil(a.satuan)})</p>
              <table className="dok-tabel">
                <thead><tr><th>No</th><th>Uraian</th><th>Kode</th><th>Satuan</th><th>Koefisien</th><th>Harga Dasar (Rp)</th><th>Jumlah Harga (Rp)</th>{tkdn && <th>TKDN (%)</th>}</tr></thead>
                <tbody>
                  {a.kelompok.flatMap((k) => [
                    <tr key={k.jenis} className="dok-grup"><td className="dok-tengah">{HURUF_JENIS[k.jenis]}</td><td colSpan={tkdn ? 7 : 6}>{LABEL_JENIS_ANALISA[k.jenis]}</td></tr>,
                    ...k.baris.map((x, i) => (
                      <tr key={x.kode}><td className="dok-tengah">{i + 1}</td><td>{x.nama}</td><td className="dok-tengah">{x.kode}</td><td className="dok-tengah">{satuanTampil(x.satuan)}</td>
                        <td className="dok-tengah">{formatDesTetap(x.koefisien, 3, 6)}</td><td className="num">{rp(x.harga)}</td><td className="num">{rp(x.jumlah)}</td>{tkdn && <td className="dok-tengah">{x.tkdn === null ? '' : formatDesTetap(x.tkdn, 2, 2)}</td>}</tr>
                    )),
                    <tr key={`${k.jenis}-s`} className="dok-sub"><td colSpan={6}>Jumlah {LABEL_JENIS_ANALISA[k.jenis].toLowerCase()}</td><td className="num">{rp(k.subtotal)}</td>{tkdn && <td />}</tr>,
                  ])}
                  <tr className="dok-sub"><td className="dok-tengah">D</td><td colSpan={5}>Jumlah harga tenaga, material dan peralatan (A + B + C)</td><td className="num">{rp(a.jumlahD)}</td>{tkdn && <td />}</tr>
                  <tr><td className="dok-tengah">E</td><td colSpan={5}>Overhead dan keuntungan ({String(a.overhead).replace('.', ',')}%)</td><td className="num">{rp(a.nilaiE)}</td>{tkdn && <td />}</tr>
                  <tr className="dok-total"><td className="dok-tengah">F</td><td colSpan={5}>Harga satuan pekerjaan (D + E)</td><td className="num">{rp(a.hargaSatuan)}</td>{tkdn && <td className="dok-tengah">{a.tkdn.persen === null ? '' : formatDesTetap(a.tkdn.persen, 2, 2)}</td>}</tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {itemBackup.length > 0 && (
        <div style={{ breakBefore: 'page' }}>
          <JudulDok kunci="judul-volume" teks="PERHITUNGAN VOLUME" />
          <table className="dok-tabel">
            <thead><tr><th>No</th><th>Uraian pekerjaan</th><th>Perhitungan</th><th>Volume</th></tr></thead>
            <tbody>
              {itemBackup.map((i, n) => {
                const segs = rencana.get(i.id)!
                const v = volumeBackup(Number(i.volume), segs)
                const baris = barisDariSegmen(segs)
                return (
                  <tr key={i.id}><td>{n + 1}</td><td>{i.uraian}</td><td className="num" style={{ textAlign: 'left' }}>
                    {baris.map((b, k) => <div key={k}>{perluNama(baris) && `${b.nama}: `}{teksBaris(b)}{baris.length > 1 && ` = ${formatAngka(hitungBaris(b).nilai ?? 0)}`}</div>)}
                  </td>
                    <td className="num">{formatAngka(v.volume)} {satuanTampil(i.satuan)}</td></tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function CetakKebutuhanIsi({ proyek, pejabat, data }: { proyek: Proyek; pejabat: PejabatProyek[]; data: DataRab }) {
  const kebutuhan = kebutuhanSumberDaya(keBarisRab(data.item, data.komponen))
  const grup = kelompokKebutuhan(kebutuhan)
  const lengkap = kebutuhan.every((x) => x.harga !== null)
  return (
    <div>
      <Kepala proyek={proyek} judul="KEBUTUHAN MATERIAL DAN TENAGA KERJA" />
      <table className="dok-tabel">
        <thead>
          <tr><th>Kode</th><th>Uraian</th><th>Satuan</th><th>Kuantitas</th><th>Harga Dasar (Rp)</th><th>Jumlah Harga (Rp)</th></tr>
        </thead>
        <tbody>
          {grup.map((g) => [
            <tr key={g.jenis} className="dok-grup"><td colSpan={6}>{JUDUL_JENIS[g.jenis]}</td></tr>,
            ...g.isi.map((x) => (
              <tr key={x.sumber_daya_id}>
                <td className="dok-tengah">{x.kode}</td><td>{x.nama}</td><td className="dok-tengah">{satuanTampil(x.satuan)}</td>
                <td className="dok-tengah">{formatDes(x.kuantitas)}</td><td className="num">{rp(x.harga)}</td><td className="num">{rp(x.biaya)}</td>
              </tr>
            )),
            <tr key={`${g.jenis}-sub`} className="dok-sub"><td colSpan={5}>Subtotal {JUDUL_JENIS[g.jenis].toLowerCase()}</td><td className="num">{rp(g.subtotal)}</td></tr>,
          ])}
        </tbody>
      </table>
      <div className="dok-penutup">
        {!lengkap && <p className="dok-terbilang">Catatan: sebagian harga dasar belum ada, biaya belum lengkap.</p>}
        <BlokTandaTangan kolom={TTD} pejabat={pejabat} lokasi={proyek.kabupaten ?? undefined} />
      </div>
    </div>
  )
}

function useDataCetak() {
  const { id } = useParams()
  const p = useProyek(id)
  const r = useRab(id)
  return { p, r }
}

export function HalamanCetakRab() {
  const { p, r } = useDataCetak()
  const { id } = useParams()
  const b = useBackup(id!)
  const a = useAhsp()
  if (p.isLoading || r.isLoading || b.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!p.data || !r.data) return <GalatMuat teks="Data tidak bisa dimuat." />
  const kode = new Map((a.data ?? []).map((x) => [x.id, x.kode]))
  return (
    <HalamanA4 namaFile={namaFileDokumen('RAB', p.data.proyek.nama_sekolah)}>
      <CetakRabIsi proyek={p.data.proyek} pejabat={p.data.pejabat} data={r.data} backup={b.data} kodeAhsp={kode} />
    </HalamanA4>
  )
}

export function HalamanCetakKebutuhan() {
  const { p, r } = useDataCetak()
  if (p.isLoading || r.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!p.data || !r.data) return <GalatMuat teks="Data tidak bisa dimuat." />
  return (
    <HalamanA4 namaFile={namaFileDokumen('Kebutuhan Material', p.data.proyek.nama_sekolah)}>
      <CetakKebutuhanIsi proyek={p.data.proyek} pejabat={p.data.pejabat} data={r.data} />
    </HalamanA4>
  )
}
