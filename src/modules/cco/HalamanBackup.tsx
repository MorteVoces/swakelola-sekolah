// Backup data volume ala RumpakaSupervisor: ukuran lapangan per segmen (Jml × P × L × T × Koef) per item RAB.
// Volume realisasi jadi usulan volume CCO; item tanpa segmen memakai volume kontrak.
import { usePanduan } from '../../layout/panduan'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useSesi } from '../../auth/useSesi'
import { bacaAngka } from '../../lib/angka-ketik'
import { useRab } from '../ahsp-rab/api-rab'
import { useFoto } from '../pengawasan/api-foto'
import { volumeKontrak } from '../pengawasan/ringkas'
import { useProyek } from '../proyek/api'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { segmenPerItem, simpanBackup, useBackup, type JenisBackup } from './api-backup'
import { useCco } from './api-cco'
import { deviasiBackup, volumeBackup, volumeSegmen, type Segmen } from './backup-core'

interface Draf { label: string; qty: string; p: string; l: string; t: string; koef: string }
const KOLOM: [keyof Omit<Draf, 'label'>, string][] = [['qty', 'Jumlah'], ['p', 'Panjang'], ['l', 'Lebar'], ['t', 'Tinggi'], ['koef', 'Koefisien']]
const keAngka = (s: string): number | null => bacaAngka(s).nilai
const salahIsi = (s: string) => bacaAngka(s).salah
const keSegmen = (d: Draf): Segmen & { label: string } => ({ label: d.label.trim(), qty: keAngka(d.qty), p: keAngka(d.p), l: keAngka(d.l), t: keAngka(d.t), koef: keAngka(d.koef) })
const teks = (n: number | null) => (n == null ? '' : String(n).replace('.', ','))
const fmt = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 })

export function HalamanBackup({ jenis = 'realisasi' }: { jenis?: JenisBackup }) {
  const rencanaMode = jenis === 'rencana'
  const { id } = useParams()
  const proyekId = id!
  const qc = useQueryClient()
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const qP = useProyek(proyekId)
  const qR = useRab(proyekId)
  const qC = useCco(proyekId)
  const qB = useBackup(proyekId)
  const qF = useFoto(proyekId)
  const tl = !!pengguna?.team_leader
  const rabDraf = qR.data?.proyek.status_rab === 'draf'
  const boleh = rencanaMode ? (bisa({ teamLeader: tl, jabatan }, 'kelola_rab') || tl) && rabDraf : bisa({ teamLeader: tl, jabatan }, 'isi_harian') || tl
  const [draf, setDraf] = useState<Record<string, Draf[]>>({})
  const [proses, setProses] = useState(false)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)

  const server = useMemo(() => segmenPerItem(qB.data ?? [], jenis), [qB.data, jenis])
  const kontrak = useMemo(() => (qC.data ? volumeKontrak(qC.data.cco, qC.data.item) : new Map<string, number>()), [qC.data])

  const panduan = usePanduan()
  if (qP.isLoading || qR.isLoading || qB.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat backup data" />
  if (!qP.data || !qR.data) return <p className="list-row text-sm" role="alert">Backup data tidak bisa dimuat.</p>

  const segmenItem = (itemId: string): Draf[] => draf[itemId] ?? (server.get(itemId) ?? []).map((s) => ({
    label: s.label, qty: teks(s.qty), p: teks(s.p), l: teks(s.l), t: teks(s.t), koef: teks(s.koef),
  }))
  const ubahItem = (itemId: string, isi: Draf[]) => setDraf({ ...draf, [itemId]: isi })
  const kotor = Object.keys(draf)
  const foto = new Map<string, number>()
  for (const f of qF.data ?? []) if (f.rab_item_id) foto.set(f.rab_item_id, (foto.get(f.rab_item_id) ?? 0) + 1)
  const jumlahSegmen = qR.data.item.reduce((s, i) => s + segmenItem(i.id).length, 0)

  async function simpan() {
    const salah = kotor.find((k) => draf[k].some((d) => KOLOM.some(([c]) => salahIsi(d[c]))))
    if (salah) {
      const it = qR.data!.item.find((i) => i.id === salah)
      setPesan({ ok: false, teks: `Ukuran segmen "${it?.uraian ?? ''}" belum benar. Periksa isian yang ditandai.` })
      return
    }
    setProses(true); setPesan(null)
    // Hanya draf yang benar-benar terkirim (objek yang sama) yang dibuang; isian baru selama menyimpan tetap.
    const kirim = new Map(kotor.map((k) => [k, draf[k]]))
    const buang = (keys: string[]) => setDraf((cur) => Object.fromEntries(Object.entries(cur).filter(([k, v]) => !(keys.includes(k) && kirim.get(k) === v))))
    let ok = 0
    try {
      for (const itemId of kotor) {
        await simpanBackup(proyekId, itemId, jenis, kirim.get(itemId)!.map(keSegmen))
        ok++
      }
      buang(kotor)
      await qc.invalidateQueries({ queryKey: ['backup', proyekId] })
      if (rencanaMode) await qc.invalidateQueries({ queryKey: ['rab', proyekId] })
      setPesan({ ok: true, teks: `${ok} item tersimpan.` })
      if (!rencanaMode) panduan('backup-realisasi', proyekId)
    } catch (e) {
      buang(kotor.slice(0, ok))
      await qc.invalidateQueries({ queryKey: ['backup', proyekId] })
      setPesan({ ok: false, teks: e instanceof Error ? e.message : 'Gagal menyimpan' })
    } finally { setProses(false) }
  }

  const menu = [...qR.data.menu].sort((a, b) => a.urutan - b.urutan)
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">{rencanaMode ? 'Backup volume RAB' : 'Backup data volume'} · {qP.data.proyek.nama_sekolah}</h1>
        <p className="form-ket w-full order-last">Digunakan untuk: {rencanaMode ? 'menghitung volume RAB per item dari ukuran (panjang × lebar × tinggi) supaya bisa ditelusuri.' : 'mencatat ukuran lapangan per segmen sebagai dasar volume CCO.'}</p>
        <Link to={`/proyek/${proyekId}/${rencanaMode ? 'rab' : 'cco'}`} className="btn btn-sm">{rencanaMode ? 'Ke RAB' : 'Ke CCO'}</Link>
        {boleh && (
          <button type="button" className="btn btn-primary btn-sm" disabled={!kotor.length || proses} onClick={() => void simpan()}>
            {proses ? 'Menyimpan…' : `Simpan perubahan (${kotor.length} item)`}
          </button>
        )}
      </div>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        {rencanaMode
          ? 'Hitung volume RAB per segmen: volume = Jml × P × L × T × Koef (isian kosong dihitung 1). Begitu disimpan, volume item RAB mengikuti jumlah segmennya.'
          : 'Isi ukuran lapangan per segmen/titik: volume = Jml × P × L × T × Koef (isian kosong dihitung 1). Volume realisasi dipakai sebagai usulan volume CCO; item tanpa segmen memakai volume kontrak.'}
      </p>
      {rencanaMode && !rabDraf && <p className="list-row text-sm" role="status">RAB sudah disahkan; backup volume hanya bisa dilihat. Buka kembali RAB untuk mengubahnya.</p>}
      <div className="grid gap-3 grid-cols-3">
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Item</p><p className="angka-sedang num">{qR.data.item.length}</p></div>
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Segmen</p><p className="angka-sedang num">{jumlahSegmen}</p></div>
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Foto</p><p className="angka-sedang num">{[...foto.values()].reduce((s, n) => s + n, 0)}</p></div>
      </div>
      {pesan && <p className={pesan.ok ? 'text-sm' : 'field-error'} role={pesan.ok ? 'status' : 'alert'}>{pesan.teks}</p>}
      <datalist id="koef-besi-sni">
        <option value="0.222">Ø6 mm (0,222 kg/m')</option><option value="0.395">Ø8 mm (0,395 kg/m')</option>
        <option value="0.617">Ø10 mm (0,617 kg/m')</option><option value="0.888">Ø12 mm (0,888 kg/m')</option>
        <option value="1.042">D13 mm (1,042 kg/m')</option><option value="1.578">D16 mm (1,578 kg/m')</option>
        <option value="2.226">D19 mm (2,226 kg/m')</option><option value="2.984">D22 mm (2,984 kg/m')</option>
      </datalist>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr><th className="p-2 text-left min-w-[14rem]">Uraian / segmen</th>{KOLOM.map(([k, l]) => <th key={k} className="p-2">{l}</th>)}
              <th className="p-2 text-right">{rencanaMode ? 'Vol. RAB' : 'Vol. kontrak'}</th><th className="p-2 text-right">{rencanaMode ? 'Vol. backup' : 'Vol. realisasi'}</th><th className="p-2 text-right">Deviasi</th></tr>
          </thead>
          <tbody>
            {menu.map((m) => [
              <tr key={m.id} className="tbl-group"><td colSpan={9} className="p-2 font-semibold">{m.nama}</td></tr>,
              ...qR.data!.item.filter((i) => i.menu_id === m.id).sort((a, b) => a.urutan - b.urutan).flatMap((i) => {
                const segs = segmenItem(i.id)
                const vk = rencanaMode ? Number(i.volume) : kontrak.get(i.id) ?? Number(i.volume)
                const vb = volumeBackup(vk, segs.map(keSegmen))
                const dev = deviasiBackup(vk, vb.volume)
                const nFoto = foto.get(i.id) ?? 0
                return [
                  <tr key={i.id} style={{ background: 'var(--bg-table-head)' }}>
                    <td colSpan={6} className="p-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold mr-auto">{i.uraian}</span>
                        <Link to={`/proyek/${proyekId}/galeri`} className="btn btn-sm btn-ghost">Foto ({nFoto})</Link>
                        {boleh && (
                          <button type="button" className="btn btn-sm" aria-label={`Tambah segmen ${i.uraian}`} disabled={proses}
                            onClick={() => ubahItem(i.id, [...segs, { label: `Segmen ${segs.length + 1}`, qty: '1', p: '', l: '', t: '', koef: '' }])}>
                            <Plus size={14} strokeWidth={1.75} aria-hidden="true" /> Segmen
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="p-2 num" data-testid="vol-kontrak">{fmt(vk)} {i.satuan}</td>
                    <td className="p-2 num" data-testid="vol-realisasi">{fmt(vb.volume)} {i.satuan}{!vb.dariSegmen && <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>dari kontrak</span>}</td>
                    <td className="p-2 num">{dev === 0 ? '0' : <span className={`badge ${dev > 0 ? 'ok' : 'warn'}`}>{dev > 0 ? '+' : ''}{fmt(dev)}</span>}</td>
                  </tr>,
                  ...segs.map((s, n) => (
                    <tr key={`${i.id}-${n}`}>
                      <td className="p-2 pl-6">
                        {boleh ? (
                          <div className="flex items-center gap-1.5">
                            <input aria-label={`Nama segmen ${n + 1} ${i.uraian}`} className="input" value={s.label} placeholder="A1 / As 1-2" disabled={proses}
                              onChange={(e) => ubahItem(i.id, segs.map((x, j) => (j === n ? { ...x, label: e.target.value } : x)))} />
                            <button type="button" className="btn btn-icon btn-ghost btn-danger" aria-label={`Hapus segmen ${n + 1} ${i.uraian}`} disabled={proses}
                              onClick={() => ubahItem(i.id, segs.filter((_, j) => j !== n))}><Trash2 size={16} strokeWidth={1.75} aria-hidden="true" /></button>
                          </div>
                        ) : s.label}
                      </td>
                      {KOLOM.map(([k, l]) => (
                        <td key={k} className="p-1">
                          {boleh ? (
                            <input aria-label={`${l} segmen ${n + 1} ${i.uraian}`} className="input num" style={{ minWidth: '4.5rem' }} inputMode="decimal"
                              list={k === 'koef' ? 'koef-besi-sni' : undefined} value={s[k]} aria-invalid={salahIsi(s[k]) || undefined} disabled={proses}
                              onChange={(e) => ubahItem(i.id, segs.map((x, j) => (j === n ? { ...x, [k]: e.target.value } : x)))} />
                          ) : <span className="num block text-right">{s[k]}</span>}
                        </td>
                      ))}
                      <td className="p-2" />
                      <td className="p-2 num">{fmt(volumeSegmen(keSegmen(s)))}</td>
                      <td className="p-2" />
                    </tr>
                  )),
                ]
              }),
            ])}
          </tbody>
        </table>
      </div>
    </section>
  )
}
