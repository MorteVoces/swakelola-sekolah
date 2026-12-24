import { aksiAda } from '../../layout/MenuAksi'
import { PilihBaris } from '../../layout/PilihBaris'
import { ringkasHasil, satuPerSatu } from '../../layout/pilih-baris-core'
import { useState } from 'react'
import { GalatMuat } from '../../layout/GalatMuat'
import { InputRupiah } from '../../layout/InputRupiah'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useSesi } from '../../auth/useSesi'
import { angkaRupiah, satuanTampil, formatRupiah, formatTanggal, parseRupiah } from '../../lib/format'
import { useRab } from '../ahsp-rab/api-rab'
import { PilihSatuan } from '../ahsp-rab/PilihSatuan'
import { useProyek } from '../proyek/api'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { hariIniIso, ringkasProgres, volumeKontrak } from '../pengawasan/ringkas'
import { hapusCco, setujuiCco, simpanCco, useCco, type Cco, type CcoItem } from './api-cco'
import { cekPagu, nilaiCco } from './cco-core'
import { segmenPerItem, useBackup } from './api-backup'
import { LABEL_STATUS_CCO, ringkasCcoTabel, statusCco, volumeBackup, type StatusCco } from './backup-core'
import { Trash2 } from 'lucide-react'
import { bacaAngka } from '../../lib/angka-ketik'

let k = 0

export function HalamanCco() {
  const { id } = useParams()
  const proyekId = id!
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const qP = useProyek(proyekId)
  const qR = useRab(proyekId)
  const qC = useCco(proyekId)
  const qB = useBackup(proyekId)
  const [ubah, setUbah] = useState<Cco | 'baru' | null>(null)
  const [galat, setGalat] = useState<string | null>(null)
  const tl = !!pengguna?.team_leader
  const boleh = bisa({ teamLeader: tl, jabatan }, 'isi_harian') || tl

  if (qP.isLoading || qR.isLoading || qC.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat CCO" />
  if (!qP.data || !qR.data || !qC.data) return <GalatMuat teks="CCO tidak bisa dimuat." />
  const proyek = qP.data.proyek
  const ring = ringkasProgres(qR.data, { harian: [], kegiatan: [], jadwal: [] }, proyek, hariIniIso())
  const hargaItem = new Map(ring.item.map((i) => [i.id, i.jumlah !== null && i.volume > 0 ? Math.round(Number(i.jumlah) / i.volume) : 0]))
  const segarkan = () => qc.invalidateQueries({ queryKey: ['cco', proyekId] })
  /** true bila berhasil; form hanya ditutup saat berhasil supaya isian tidak hilang. */
  const jalankan = async (f: () => Promise<unknown>) => {
    setGalat(null)
    try { await f(); await segarkan(); return true } catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal'); return false }
  }
  const kontrak = volumeKontrak(qC.data.cco, qC.data.item)
  const backup = segmenPerItem(qB.data ?? [], 'realisasi')
  const aktif = qC.data.cco.some((c) => c.status === 'disetujui')
  // Nilai kontrak berjalan = RAB + selisih semua CCO yang sudah disetujui (selain yang sedang diubah)
  const bersihDisetujui = (kecuali?: string) => qC.data!.cco.filter((c) => c.status === 'disetujui' && c.id !== kecuali)
    .reduce((s, c) => s + nilaiCco(qC.data!.item.filter((x) => x.cco_id === c.id)).bersih, 0)

  const ccoPer = new Map(qC.data.cco.map((c) => [c.id, c]))
  const nilaiPer = (id: string) => nilaiCco(qC.data!.item.filter((x) => x.cco_id === id))
  const bisaHapus = (c: Cco) => c.status === 'usulan' && boleh
  const setujui = (c: Cco) => { if (window.confirm('Setujui CCO ini? Setelah disetujui tidak bisa diubah.')) void jalankan(() => setujuiCco(c.id)) }
  const hapus = (c: Cco) => { if (window.confirm('Hapus usulan CCO ini?')) void jalankan(() => hapusCco(c.id)) }
  const hapusBanyak = async (ids: string[]) => {
    const bisa = ids.filter((id) => bisaHapus(ccoPer.get(id)!))
    const lewat = ids.length - bisa.length
    if (!window.confirm(`Hapus ${bisa.length} usulan CCO?${lewat ? ` ${lewat} CCO yang sudah disetujui dilewati.` : ''}`)) return
    const h = await satuPerSatu(bisa, hapusCco)
    await segarkan()
    setGalat(h.gagal.length ? ringkasHasil(h, 'usulan CCO') : null)
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">CCO / adendum</h1>
      </div>
      <p className="form-ket">Digunakan untuk: mengusulkan perubahan volume atau pekerjaan setelah RAB dikunci pengawas; Team Leader yang menyetujui.</p>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        Pengawas mengusulkan perubahan volume (bisa diambil dari <Link to={`/proyek/${proyekId}/backup`} className="underline">Backup data volume</Link>); Team Leader menyetujui. CCO yang disetujui terkunci dan volume &amp; bobotnya langsung dipakai di dashboard, kurva S, dan laporan.
      </p>
      {aktif && <p><span className="badge ok">Volume &amp; bobot CCO aktif</span></p>}
      {galat && <p className="field-error" role="alert">{galat}</p>}
      {boleh && !ubah && <button type="button" className="btn btn-primary" onClick={() => setUbah('baru')}>Usulkan CCO</button>}
      {ubah && (
        <FormCco proyekId={proyekId} awal={ubah === 'baru' ? null : ubah} item={ubah === 'baru' ? [] : qC.data.item.filter((x) => x.cco_id === ubah.id)}
          menu={qR.data.menu}
          rab={[...qR.data.item].sort((a, b) => a.urutan - b.urutan).map((i) => {
            const vk = kontrak.get(i.id) ?? Number(i.volume)
            const segs = backup.get(i.id) ?? []
            return { id: i.id, menu_id: i.menu_id, uraian: i.uraian, satuan: i.satuan, volume: vk, asli: Number(i.volume), harga: hargaItem.get(i.id) ?? 0, backup: segs.length ? volumeBackup(vk, segs).volume : null }
          })}
          totalRab={Number(ring.total) + bersihDisetujui(ubah === 'baru' ? undefined : ubah.id)} nilaiBantuan={proyek.nilai_bantuan}
          onBatal={() => setUbah(null)} onSimpan={async (c, it) => { if (await jalankan(() => simpanCco(c, it))) setUbah(null) }} />
      )}
      {qC.data.cco.length === 0 && !ubah && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada CCO.</p>}
      {qC.data.cco.length > 0 && (
      <PilihBaris urut={qC.data.cco.map((c) => c.id)} sebutan="CCO" label={(id) => `${ccoPer.get(id)!.nomor || 'CCO'} ${formatTanggal(ccoPer.get(id)!.tanggal)}`}
        aksi={(id) => {
          const c = ccoPer.get(id)!
          const usulan = c.status === 'usulan'
          return aksiAda(usulan && boleh && { label: 'Ubah', jalankan: () => setUbah(c) }, { label: 'Cetak', jalankan: () => navigate(`/proyek/${proyekId}/cetak/cco/${id}`) },
            usulan && tl && { label: 'Setujui', jalankan: () => setujui(c) }, bisaHapus(c) && { label: 'Hapus', bahaya: true, jalankan: () => hapus(c) })
        }}
        aksiBanyak={(ids) => aksiAda(boleh && { label: 'Hapus', bahaya: true, mati: !ids.some((id) => bisaHapus(ccoPer.get(id)!)) && 'CCO yang disetujui tidak bisa dihapus', jalankan: () => void hapusBanyak(ids) })}
        salin={{ kepala: ['Status', 'Nomor', 'Tanggal', 'Alasan', 'Tambah (Rp)', 'Kurang (Rp)'], baris: (id) => { const c = ccoPer.get(id)!; const n = nilaiPer(id); return [c.status === 'disetujui' ? 'Disetujui' : 'Usulan', c.nomor, formatTanggal(c.tanggal), c.alasan, n.tambah, n.kurang] } }}>
      {(t) => (<>
      <div className="flex justify-end">{t.tombol(true)}</div>
      {qC.data.cco.map((c) => {
        const n = nilaiPer(c.id)
        return (
          <div key={c.id} {...t.baris(c.id, 'list-row flex flex-wrap items-center gap-2')}>
            {t.centangan(c.id)}
            <span className={`badge ${c.status === 'disetujui' ? 'ok' : 'warn'}`}>{c.status === 'disetujui' ? 'Disetujui' : 'Usulan'}</span>
            <span className="mr-auto">{c.nomor || 'CCO'} · {formatTanggal(c.tanggal)} · {c.alasan}</span>
            <span className="num text-sm">+{formatRupiah(n.tambah)} / −{formatRupiah(n.kurang)}</span>
            <Link to={`/proyek/${proyekId}/cetak/cco/${c.id}`} className="btn btn-sm btn-ghost">Cetak</Link>
            {c.status === 'usulan' && boleh && <button type="button" className="btn btn-sm" onClick={() => setUbah(c)}>Ubah</button>}
            {c.status === 'usulan' && tl && <button type="button" className="btn btn-sm" onClick={() => setujui(c)}>Setujui</button>}
            {c.status === 'usulan' && boleh && <button type="button" className="btn btn-sm btn-ghost btn-danger" onClick={() => hapus(c)}>Hapus</button>}
          </div>
        )
      })}
      </>)}
      </PilihBaris>
      )}
    </section>
  )
}

type BarisBaru = { kunci: number; uraian: string; satuan: string; volume: string; harga: string }
interface ItemTabel { id: string; menu_id: string; uraian: string; satuan: string; volume: number; asli: number; harga: number; backup: number | null }
const teksVol = (n: number) => String(Math.round(n * 1e4) / 1e4).replace('.', ',')
/** NaN bila kosong/tidak terbaca (dibedakan lewat salahVol). */
const keVol = (t: string) => bacaAngka(t).nilai ?? NaN
const salahVol = (t: string) => !Number.isFinite(keVol(t)) || keVol(t) < 0
const KELAS_STATUS: Record<StatusCco, string> = { tetap: '', tambah: 'ok', kurang: 'warn', dihapus: 'bad', baru: 'ok' }

/** Usulan CCO ala RumpakaSupervisor: semua item RAB dalam satu tabel, volume CCO bisa diambil dari backup data. */
function FormCco({ proyekId, awal, item, menu, rab, totalRab, nilaiBantuan, onBatal, onSimpan }: {
  proyekId: string
  awal: Cco | null
  item: CcoItem[]
  menu: { id: string; nama: string; urutan: number }[]
  rab: ItemTabel[]
  totalRab: number
  nilaiBantuan: number
  onBatal: () => void
  onSimpan: (c: Omit<Cco, 'id' | 'status'> & { id?: string }, item: Omit<CcoItem, 'id' | 'cco_id' | 'proyek_id'>[]) => Promise<void>
}) {
  const [nomor, setNomor] = useState(awal?.nomor ?? '')
  const [tanggal, setTanggal] = useState(awal?.tanggal ?? hariIniIso())
  const [alasan, setAlasan] = useState(awal?.alasan ?? '')
  const [vol, setVol] = useState<Record<string, string>>(() => Object.fromEntries(rab.map((r) => {
    const ada = item.find((x) => x.rab_item_id === r.id)
    return [r.id, teksVol(ada ? ada.volume_menjadi : r.volume)]
  })))
  const [baru, setBaru] = useState<BarisBaru[]>(() => item.filter((x) => !x.rab_item_id).map((x) => ({
    kunci: ++k, uraian: x.uraian, satuan: x.satuan, volume: teksVol(x.volume_menjadi), harga: String(x.harga_satuan) })))
  const [hanyaBerubah, setHanyaBerubah] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)

  const volCco = (r: ItemTabel) => { const v = keVol(vol[r.id] ?? ''); return Number.isFinite(v) && v >= 0 ? v : r.volume }
  const hargaBaru = (b: BarisBaru) => parseRupiah(b.harga) ?? Math.round(keVol(b.harga) || 0)
  const tabel = [
    ...rab.map((r) => ({ baru: false, kontrak: r.volume, cco: volCco(r), harga: r.harga, asli: r.asli })),
    ...baru.map((b) => ({ baru: true, kontrak: 0, cco: keVol(b.volume) || 0, harga: hargaBaru(b) })),
  ]
  const ring = ringkasCcoTabel(tabel)
  const pagu = cekPagu(totalRab, ring.bersih, nilaiBantuan)
  const setBarisBaru = (i: number, o: Partial<BarisBaru>) => setBaru(baru.map((b, j) => (j === i ? { ...b, ...o } : b)))

  async function simpan() {
    setGalat(null)
    if (!alasan.trim()) return setGalat('Tulis alasan perubahan')
    const salah = rab.find((r) => salahVol(vol[r.id] ?? ''))
    if (salah) return setGalat(`Volume CCO "${salah.uraian}" belum benar`)
    if (baru.some((b) => !b.uraian.trim() || !b.satuan.trim() || salahVol(b.volume))) return setGalat('Pekerjaan baru perlu uraian, satuan, dan volume')
    const berubah = rab.filter((r) => Math.abs(volCco(r) - r.volume) > 1e-9)
    if (!berubah.length && !baru.length) return setGalat('Belum ada volume yang berubah')
    await onSimpan({ id: awal?.id, proyek_id: proyekId, nomor: nomor.trim(), tanggal, alasan: alasan.trim() }, [
      ...berubah.map((r) => ({ rab_item_id: r.id, uraian: r.uraian, satuan: r.satuan, volume_semula: r.volume, volume_menjadi: volCco(r), harga_satuan: r.harga })),
      ...baru.map((b) => ({ rab_item_id: null, uraian: b.uraian.trim(), satuan: b.satuan.trim(), volume_semula: 0, volume_menjadi: keVol(b.volume), harga_satuan: hargaBaru(b) })),
    ])
  }

  const urutMenu = [...menu].sort((a, b) => a.urutan - b.urutan)
  const adaBackup = rab.some((r) => r.backup !== null)
  return (
    <div className="card space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className="label" htmlFor="cco-nomor">Nomor</label><input id="cco-nomor" className="input" value={nomor} onChange={(e) => setNomor(e.target.value)} /></div>
        <div><label className="label" htmlFor="cco-tanggal">Tanggal</label><input id="cco-tanggal" type="date" className="input" value={tanggal} onChange={(e) => setTanggal(e.target.value)} /></div>
        <div><label className="label" htmlFor="cco-alasan">Alasan perubahan</label><input id="cco-alasan" className="input" value={alasan} onChange={(e) => setAlasan(e.target.value)} /></div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-sm" disabled={!adaBackup} title={adaBackup ? undefined : 'Belum ada segmen di Backup data volume'}
          onClick={() => setVol({ ...vol, ...Object.fromEntries(rab.filter((r) => r.backup !== null).map((r) => [r.id, teksVol(r.backup!)])) })}>Ambil volume dari backup data</button>
        <button type="button" className="btn btn-sm" onClick={() => setVol(Object.fromEntries(rab.map((r) => [r.id, teksVol(r.volume)])))}>Samakan semua volume CCO = kontrak awal</button>
        <button type="button" className="btn btn-sm" onClick={() => setBaru([...baru, { kunci: ++k, uraian: '', satuan: '', volume: '', harga: '' }])}>Tambah pekerjaan baru</button>
        <label className="inline-flex items-center gap-2 text-sm ml-auto"><input type="checkbox" checked={hanyaBerubah} onChange={(e) => setHanyaBerubah(e.target.checked)} /> Hanya yang berubah</label>
      </div>
      <div className="overflow-x-auto">
        <table className="tabel tabel-rupiah tabel-isian w-full text-sm">
          <thead><tr>
            <th className="kiri min-w-[12rem]">Uraian</th><th>Satuan</th><th>Volume kontrak</th><th>Volume backup</th>
            <th>Volume CCO</th><th>Harga Satuan (Rp)</th><th className="kanan">Jumlah kontrak (Rp)</th><th className="kanan">Jumlah CCO (Rp)</th><th className="kanan">Selisih (Rp)</th><th>Status</th>
          </tr></thead>
          <tbody>
            {urutMenu.map((m) => {
              const isi = rab.filter((r) => r.menu_id === m.id).filter((r) => !hanyaBerubah || salahVol(vol[r.id] ?? '') || Math.abs(volCco(r) - r.volume) > 1e-9)
              if (!isi.length) return null
              return [
                <tr key={m.id} className="baris-ruang"><td colSpan={10} className="kiri">{m.nama}</td></tr>,
                ...isi.map((r) => {
                  const v = volCco(r)
                  const st = statusCco({ baru: false, kontrak: r.volume, cco: v })
                  const jk = Math.round(r.volume * r.harga)
                  const jc = Math.round(v * r.harga)
                  return (
                    <tr key={r.id}>
                      <td className="kiri">{r.uraian}</td><td>{satuanTampil(r.satuan)}</td>
                      <td>{teksVol(r.volume)}</td><td>{r.backup === null ? '—' : teksVol(r.backup)}</td>
                      <td className="p-1"><input aria-label={`Volume CCO ${r.uraian}`} className="input text-center" style={{ minWidth: '5.5rem' }} inputMode="decimal" value={vol[r.id] ?? ''}
                        aria-invalid={salahVol(vol[r.id] ?? '') || undefined} aria-describedby={salahVol(vol[r.id] ?? '') ? `cco-g-${r.id}` : undefined}
                        onChange={(e) => setVol({ ...vol, [r.id]: e.target.value })} />
                        {salahVol(vol[r.id] ?? '') && <p id={`cco-g-${r.id}`} className="field-error">Angka tidak terbaca</p>}</td>
                      <td>{angkaRupiah(r.harga)}</td><td className="kanan">{angkaRupiah(jk)}</td><td className="kanan">{angkaRupiah(jc)}</td>
                      <td className="kanan">{jc === jk ? '' : `${jc > jk ? '+' : '−'}${angkaRupiah(Math.abs(jc - jk))}`}</td>
                      <td className="p-2 text-center"><span className={`badge ${KELAS_STATUS[st]}`}>{LABEL_STATUS_CCO[st]}</span></td>
                    </tr>
                  )
                }),
              ]
            })}
            {baru.length > 0 && <tr className="baris-ruang"><td colSpan={10} className="kiri">Pekerjaan baru (tambah)</td></tr>}
            {baru.map((b, i) => {
              const v = keVol(b.volume) || 0
              const h = hargaBaru(b)
              return (
                <tr key={b.kunci}>
                  <td className="p-1"><input aria-label={`Uraian pekerjaan baru ${i + 1}`} className="input" value={b.uraian} onChange={(e) => setBarisBaru(i, { uraian: e.target.value })} /></td>
                  <td className="p-1" style={{ minWidth: '5.5rem' }}><PilihSatuan jenis="pekerjaan" aria-label={`Satuan pekerjaan baru ${i + 1}`} value={b.satuan} onChange={(v) => setBarisBaru(i, { satuan: v })} /></td>
                  <td>0</td><td>—</td>
                  <td className="p-1"><input aria-label={`Volume pekerjaan baru ${i + 1}`} className="input text-center" style={{ minWidth: '5.5rem' }} inputMode="decimal" value={b.volume} onChange={(e) => setBarisBaru(i, { volume: e.target.value })} /></td>
                  <td className="p-1"><InputRupiah tanpaRp aria-label={`Harga satuan pekerjaan baru ${i + 1}`} style={{ minWidth: '8rem' }} value={b.harga} onChange={(e) => setBarisBaru(i, { harga: e.target.value })} /></td>
                  <td className="kanan">{angkaRupiah(0)}</td><td className="kanan">{angkaRupiah(Math.round(v * h))}</td><td className="kanan">+{angkaRupiah(Math.round(v * h))}</td>
                  <td className="p-2 text-center">
                    <span className="badge ok">Baru</span>
                    <button type="button" className="btn btn-icon btn-ghost btn-danger" aria-label={`Hapus pekerjaan baru ${i + 1}`} onClick={() => {
                      if ((b.uraian.trim() || b.volume.trim() || b.harga.trim()) && !window.confirm(`Hapus "${b.uraian.trim() || `pekerjaan baru ${i + 1}`}" dari usulan?`)) return
                      setBaru(baru.filter((_, j) => j !== i))
                    }}>
                      <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div role="status" aria-label="Ringkasan CCO" className="text-sm num space-y-1">
        <p><span className={`badge ${ring.jenis === 'cco' ? 'ok' : 'warn'}`}>{ring.jenis === 'cco' ? 'CCO (nilai kontrak tetap)' : 'Adendum (nilai kontrak berubah)'}</span></p>
        <p>Nilai kontrak {formatRupiah(ring.nilaiKontrak)} → nilai CCO {formatRupiah(ring.nilaiCco)} · Tambah {formatRupiah(ring.tambah)} · Kurang {formatRupiah(ring.kurang)} · Perubahan {ring.persen.toLocaleString('id-ID')}%</p>
        {ring.lebih10 && <p><span className="badge bad">Perubahan kumulatif {ring.persenKumulatif.toLocaleString('id-ID')}% dari kontrak awal (lebih dari 10%)</span></p>}
        {pagu.melebihi && <p><span className="badge bad">Nilai baru {formatRupiah(pagu.baru)} melebihi nilai kontrak {formatRupiah(nilaiBantuan)}</span></p>}
      </div>
      {galat && <p className="field-error" role="alert">{galat}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn" onClick={onBatal}>Batal</button>
        <button type="button" className="btn btn-primary" onClick={() => void simpan()}>Simpan usulan</button>
      </div>
    </div>
  )
}
