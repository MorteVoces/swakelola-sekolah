// Backup data volume (Pengawas) ala RumpakaSupervisor: ukuran lapangan per segmen (Jml × P × L × T × Koef) per item RAB.
// Volume realisasi jadi usulan volume CCO; item tanpa segmen memakai volume kontrak.
// Backup volume rencana (Perencana) ada di HalamanBackupRencana (kolom perhitungan berupa rumus).
import { satuanTampil } from '../../lib/format'
import { GalatMuat } from '../../layout/GalatMuat'
import { aksiAda } from '../../layout/MenuAksi'
import { PilihBaris } from '../../layout/PilihBaris'
import { usePanduan } from '../../layout/panduan'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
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
import { segmenPerItem, simpanBackup, useBackup } from './api-backup'
import { useCco } from './api-cco'
import { deviasiBackup, KOEFISIEN_BESI, volumeBackup, volumeSegmen, type Segmen } from './backup-core'

interface Draf { label: string; qty: string; p: string; l: string; t: string; koef: string }
const KOLOM: [keyof Omit<Draf, 'label'>, string][] = [['qty', 'Jumlah'], ['p', 'Panjang'], ['l', 'Lebar'], ['t', 'Tinggi'], ['koef', 'Koefisien']]
const keAngka = (s: string): number | null => bacaAngka(s).nilai
const salahIsi = (s: string) => bacaAngka(s).salah
const keSegmen = (d: Draf): Segmen & { label: string } => ({ label: d.label.trim(), qty: keAngka(d.qty), p: keAngka(d.p), l: keAngka(d.l), t: keAngka(d.t), koef: keAngka(d.koef) })
const teks = (n: number | null) => (n == null ? '' : String(n).replace('.', ','))
const fmt = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 })

export function HalamanBackup() {
  const jenis = 'realisasi' as const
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
  const qF = useFoto(proyekId)
  const tl = !!pengguna?.team_leader
  const boleh = bisa({ teamLeader: tl, jabatan }, 'isi_harian') || tl
  const [draf, setDraf] = useState<Record<string, Draf[]>>({})
  const [proses, setProses] = useState(false)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)

  const server = useMemo(() => segmenPerItem(qB.data ?? [], jenis), [qB.data, jenis])
  const kontrak = useMemo(() => (qC.data ? volumeKontrak(qC.data.cco, qC.data.item) : new Map<string, number>()), [qC.data])

  const panduan = usePanduan()
  if (qP.isLoading || qR.isLoading || qB.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat backup data" />
  if (!qP.data || !qR.data) return <GalatMuat teks="Backup data tidak bisa dimuat." />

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
      setPesan({ ok: true, teks: `${ok} item tersimpan.` })
      panduan('backup-realisasi', proyekId)
    } catch (e) {
      buang(kotor.slice(0, ok))
      await qc.invalidateQueries({ queryKey: ['backup', proyekId] })
      setPesan({ ok: false, teks: e instanceof Error ? e.message : 'Gagal menyimpan' })
    } finally { setProses(false) }
  }

  const menu = [...qR.data.menu].sort((a, b) => a.urutan - b.urutan)
  const itemUrut = menu.flatMap((m) => qR.data!.item.filter((i) => i.menu_id === m.id).sort((a, b) => a.urutan - b.urutan))
  // Baris yang bisa dipilih: item ("<id>") dan segmennya ("<id>|<urutan>")
  const urut = itemUrut.flatMap((i) => [i.id, ...segmenItem(i.id).map((_, n) => `${i.id}|${n}`)])
  const pecah = (id: string) => { const [itemId, n] = id.split('|'); return { item: itemUrut.find((i) => i.id === itemId)!, n: n === undefined ? null : Number(n) } }
  const tambahSegmen = (itemId: string) => { const s = segmenItem(itemId); ubahItem(itemId, [...s, { label: `Segmen ${s.length + 1}`, qty: '1', p: '', l: '', t: '', koef: '' }]) }
  const hapusSegmen = (ids: string[], kosongkan: () => void) => {
    if (ids.length > 1 && !window.confirm(`Hapus ${ids.length} segmen? Baru berlaku setelah disimpan.`)) return
    kosongkan()
    const buang = new Set(ids)
    setDraf({ ...draf, ...Object.fromEntries([...new Set(ids.map((id) => pecah(id).item.id))].map((k) => [k, segmenItem(k).filter((_, n) => !buang.has(`${k}|${n}`))])) })
  }
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Backup data volume</h1>
        <p className="form-ket w-full order-last">Digunakan untuk: mencatat ukuran lapangan per segmen sebagai dasar volume CCO.</p>
        <Link to={`/proyek/${proyekId}/cco`} className="btn btn-sm">Ke CCO</Link>
        {boleh && (
          <button type="button" className="btn btn-primary btn-sm" disabled={!kotor.length || proses} onClick={() => void simpan()}>
            {proses ? 'Menyimpan…' : `Simpan perubahan (${kotor.length} item)`}
          </button>
        )}
      </div>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        Isi ukuran lapangan per segmen/titik: volume = Jml × P × L × T × Koef (isian kosong dihitung 1). Volume realisasi dipakai sebagai usulan volume CCO; item tanpa segmen memakai volume kontrak.
      </p>
      <div className="grid gap-3 grid-cols-3">
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Item</p><p className="angka-sedang num">{qR.data.item.length}</p></div>
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Segmen</p><p className="angka-sedang num">{jumlahSegmen}</p></div>
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Foto</p><p className="angka-sedang num">{[...foto.values()].reduce((s, n) => s + n, 0)}</p></div>
      </div>
      {pesan && <p className={pesan.ok ? 'text-sm' : 'field-error'} role={pesan.ok ? 'status' : 'alert'}>{pesan.teks}</p>}
      <datalist id="koef-besi-sni">
        {KOEFISIEN_BESI.map((b) => <option key={b.nama} value={teks(b.koef)}>{b.nama} mm ({teks(b.koef)} kg/m)</option>)}
      </datalist>
      <PilihBaris urut={urut} sebutan="baris" label={(id) => { const { item, n } = pecah(id); return n === null ? item.uraian : `segmen ${n + 1} ${item.uraian}` }}
        aksi={(id, kosongkan) => {
          const { item, n } = pecah(id)
          return aksiAda(boleh && !proses && { label: 'Tambah segmen', jalankan: () => tambahSegmen(item.id) }, n === null && { label: 'Lihat foto', jalankan: () => navigate(`/proyek/${proyekId}/galeri`) },
            boleh && !proses && n !== null && { label: 'Hapus segmen', bahaya: true, jalankan: () => hapusSegmen([id], kosongkan) })
        }}
        aksiBanyak={(ids, kosongkan) => { const s = ids.filter((id) => pecah(id).n !== null); return aksiAda(boleh && !proses && { label: 'Hapus segmen', bahaya: true, mati: !s.length && 'Tidak ada segmen yang dipilih', jalankan: () => hapusSegmen(s, kosongkan) }) }}
        salin={{
          kepala: ['Uraian / segmen', ...KOLOM.map(([, l]) => l), 'Vol. kontrak', 'Vol. realisasi', 'Satuan'],
          baris: (id) => {
            const { item, n } = pecah(id)
            const segs = segmenItem(item.id)
            if (n !== null) return [segs[n].label, ...KOLOM.map(([k]) => segs[n][k]), '', volumeSegmen(keSegmen(segs[n])), satuanTampil(item.satuan)]
            const vk = kontrak.get(item.id) ?? Number(item.volume)
            return [item.uraian, ...KOLOM.map(() => ''), vk, volumeBackup(vk, segs.map(keSegmen)).volume, satuanTampil(item.satuan)]
          },
        }}>
      {(t) => (<>
      <div className="flex justify-end">{t.tombol()}</div>
      <div className="card overflow-x-auto p-0">
        <table className="tabel w-full text-sm">
          <thead>
            <tr>{t.kepala}<th className="p-2 text-left min-w-[14rem]">Uraian / segmen</th>{KOLOM.map(([k, l]) => <th key={k} className="p-2">{l}</th>)}
              <th className="p-2 text-right">Vol. kontrak</th><th className="p-2 text-right">Vol. realisasi</th><th className="p-2 text-right">Deviasi</th></tr>
          </thead>
          <tbody>
            {menu.map((m) => [
              <tr key={m.id} className="baris-ruang"><td colSpan={9 + t.kolom} className="p-2 font-semibold">{m.nama}</td></tr>,
              ...qR.data!.item.filter((i) => i.menu_id === m.id).sort((a, b) => a.urutan - b.urutan).flatMap((i) => {
                const segs = segmenItem(i.id)
                const vk = kontrak.get(i.id) ?? Number(i.volume)
                const vb = volumeBackup(vk, segs.map(keSegmen))
                const dev = deviasiBackup(vk, vb.volume)
                const nFoto = foto.get(i.id) ?? 0
                return [
                  <tr key={i.id} {...t.baris(i.id, 'baris-judul')}>
                    {t.kotak(i.id)}
                    <td colSpan={6} className="p-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold mr-auto">{i.uraian}</span>
                        <Link to={`/proyek/${proyekId}/galeri`} className="btn btn-sm btn-ghost">Foto ({nFoto})</Link>
                        {boleh && (
                          <button type="button" className="btn btn-sm" aria-label={`Tambah segmen ${i.uraian}`} disabled={proses}
                            onClick={() => tambahSegmen(i.id)}>
                            <Plus size={14} strokeWidth={1.75} aria-hidden="true" /> Segmen
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="p-2 num" data-testid="vol-kontrak">{fmt(vk)} {satuanTampil(i.satuan)}</td>
                    <td className="p-2 num" data-testid="vol-realisasi">{fmt(vb.volume)} {satuanTampil(i.satuan)}{!vb.dariSegmen && <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>dari kontrak</span>}</td>
                    <td className="p-2 num">{dev === 0 ? '0' : <span className={`badge ${dev > 0 ? 'ok' : 'warn'}`}>{dev > 0 ? '+' : ''}{fmt(dev)}</span>}</td>
                  </tr>,
                  ...segs.map((s, n) => (
                    <tr key={`${i.id}-${n}`} {...t.baris(`${i.id}|${n}`)}>
                      {t.kotak(`${i.id}|${n}`)}
                      <td className="p-2 pl-6">
                        {boleh ? (
                          <div className="flex items-center gap-1.5">
                            <input aria-label={`Nama segmen ${n + 1} ${i.uraian}`} className="input" value={s.label} placeholder="A1 / As 1-2" disabled={proses}
                              onChange={(e) => ubahItem(i.id, segs.map((x, j) => (j === n ? { ...x, label: e.target.value } : x)))} />
                            <button type="button" className="btn btn-icon btn-ghost btn-danger" aria-label={`Hapus segmen ${n + 1} ${i.uraian}`} disabled={proses}
                              onClick={() => hapusSegmen([`${i.id}|${n}`], t.kosongkan)}><Trash2 size={16} strokeWidth={1.75} aria-hidden="true" /></button>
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
      </>)}
      </PilihBaris>
    </section>
  )
}
