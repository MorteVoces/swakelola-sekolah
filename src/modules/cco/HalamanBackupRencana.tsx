// Backup volume RAB (Perencana): satu kolom "Perhitungan" per item, diketik seperti rumus Excel
// (6,97 × 8,12 + 0,232 × 3,335). Begitu disimpan, volume item RAB mengikuti hasilnya. Tanpa segmen, tanpa foto.
import { satuanTampil } from '../../lib/format'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useSesi } from '../../auth/useSesi'
import { useRab } from '../ahsp-rab/api-rab'
import { useProyek } from '../proyek/api'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { segmenPerItem, simpanBackup, useBackup } from './api-backup'
import { deviasiBackup, hitungRumus, rumusDariSegmen } from './backup-core'

const fmt = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 })

export function HalamanBackupRencana() {
  const { id } = useParams()
  const proyekId = id!
  const qc = useQueryClient()
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const qP = useProyek(proyekId)
  const qR = useRab(proyekId)
  const qB = useBackup(proyekId)
  const tl = !!pengguna?.team_leader
  const rabDraf = qR.data?.proyek.status_rab === 'draf' && !qR.data.proyek.rab_diajukan_pada
  const boleh = (bisa({ teamLeader: tl, jabatan }, 'kelola_rab') || tl) && rabDraf
  const [draf, setDraf] = useState<Record<string, string>>({})
  const [proses, setProses] = useState(false)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const server = useMemo(() => segmenPerItem(qB.data ?? [], 'rencana'), [qB.data])

  if (qP.isLoading || qR.isLoading || qB.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat backup volume" />
  if (!qP.data || !qR.data) return <p className="list-row text-sm" role="alert">Backup volume tidak bisa dimuat.</p>

  const rumusItem = (itemId: string) => draf[itemId] ?? rumusDariSegmen(server.get(itemId) ?? [])
  const kotor = Object.keys(draf)
  const items = qR.data.item
  const sudah = items.filter((i) => rumusItem(i.id).trim()).length

  async function simpan() {
    const salah = kotor.find((k) => hitungRumus(draf[k]).salah)
    if (salah) {
      const it = items.find((i) => i.id === salah)
      setPesan({ ok: false, teks: `Perhitungan "${it?.uraian ?? ''}" belum benar. Periksa isian yang ditandai.` })
      return
    }
    setProses(true); setPesan(null)
    const kirim = new Map(kotor.map((k) => [k, draf[k]]))
    // Hanya draf yang terkirim (nilai yang sama) yang dibuang; isian baru selama menyimpan tetap.
    const buang = (keys: string[]) => setDraf((cur) => Object.fromEntries(Object.entries(cur).filter(([k, v]) => !(keys.includes(k) && kirim.get(k) === v))))
    let ok = 0
    try {
      for (const itemId of kotor) {
        const rumus = kirim.get(itemId)!.trim()
        const h = hitungRumus(rumus)
        await simpanBackup(proyekId, itemId, 'rencana', h.nilai === null ? [] : [{ label: '', rumus, qty: h.nilai, p: null, l: null, t: null, koef: null }])
        ok++
      }
      buang(kotor)
      await qc.invalidateQueries({ queryKey: ['backup', proyekId] })
      await qc.invalidateQueries({ queryKey: ['rab', proyekId] })
      setPesan({ ok: true, teks: `${ok} item tersimpan.` })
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
        <h1 className="text-lg font-semibold mr-auto">Backup volume RAB · {qP.data.proyek.nama_sekolah}</h1>
        <p className="form-ket w-full order-last">Digunakan untuk: menghitung volume tiap item RAB dengan rumus, seperti lembar perhitungan volume di Excel.</p>
        <Link to={`/proyek/${proyekId}/rab`} className="btn btn-sm">Ke RAB</Link>
        {boleh && (
          <button type="button" className="btn btn-primary btn-sm" disabled={!kotor.length || proses} onClick={() => void simpan()}>
            {proses ? 'Menyimpan…' : `Simpan perubahan (${kotor.length} item)`}
          </button>
        )}
      </div>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        Ketik perhitungan dengan angka, + − × : dan kurung, mis. <span className="num">6,97 × 8,12 + 0,232 × 3,335</span>. Begitu disimpan, volume item RAB mengikuti hasilnya. Kosongkan bila volume diketik langsung di RAB.
      </p>
      {!rabDraf && <p className="list-row text-sm" role="status">{qR.data.proyek.status_rab === 'draf' ? 'RAB sedang menunggu dicek; backup volume hanya bisa dilihat. Tarik kembali RAB di halaman RAB untuk mengubahnya.' : 'RAB sudah terkunci; backup volume hanya bisa dilihat. Buka kunci RAB dulu untuk mengubahnya.'}</p>}
      <div className="grid gap-3 grid-cols-2">
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Item</p><p className="angka-sedang num">{items.length}</p></div>
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Sudah dihitung</p><p className="angka-sedang num">{sudah}</p></div>
      </div>
      {pesan && <p className={pesan.ok ? 'text-sm' : 'field-error'} role={pesan.ok ? 'status' : 'alert'}>{pesan.teks}</p>}
      <div className="card overflow-x-auto p-0">
        <table className="tabel tabel-rupiah tabel-isian w-full text-sm" style={{ minWidth: 720 }}>
          <thead>
            <tr>
              <th className="kiri" style={{ width: '32%' }}>Uraian pekerjaan</th>
              <th className="kiri">Perhitungan</th>
              <th style={{ width: '6%' }}>Satuan</th>
              <th style={{ width: '10%' }}>Volume RAB</th>
              <th style={{ width: '10%' }}>Volume backup</th>
              <th style={{ width: '9%' }}>Deviasi</th>
            </tr>
          </thead>
          <tbody>
            {menu.map((m) => [
              <tr key={m.id} className="baris-ruang"><td colSpan={6} className="kiri">{m.nama}</td></tr>,
              ...items.filter((i) => i.menu_id === m.id).sort((a, b) => a.urutan - b.urutan).map((i) => {
                const rumus = rumusItem(i.id)
                const h = hitungRumus(rumus)
                const vRab = Number(i.volume)
                const vBackup = h.nilai ?? vRab
                const dev = deviasiBackup(vRab, vBackup)
                return (
                  <tr key={i.id} aria-label={i.uraian}>
                    <td className="kiri" style={{ overflowWrap: 'anywhere' }}>{i.uraian}</td>
                    <td className="kiri">
                      {boleh ? (
                        <>
                          <input aria-label={`Perhitungan ${i.uraian}`} className={`input num text-left${h.salah ? ' input-error' : ''}`} inputMode="decimal"
                            placeholder="Contoh: 6,97 × 8,12" value={rumus} aria-invalid={h.salah || undefined} disabled={proses}
                            onChange={(e) => setDraf({ ...draf, [i.id]: e.target.value })} />
                          {h.salah && <p className="field-error">Rumus tidak terbaca</p>}
                        </>
                      ) : <span className="num block py-1">{rumus || '—'}</span>}
                    </td>
                    <td>{satuanTampil(i.satuan)}</td>
                    <td>{fmt(vRab)}</td>
                    <td data-testid="vol-backup">
                      {fmt(vBackup)}{h.nilai === null && <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>dari RAB</span>}
                    </td>
                    <td>{dev === 0 ? '0' : <span className={`badge ${dev > 0 ? 'ok' : 'warn'}`}>{dev > 0 ? '+' : ''}{fmt(dev)}</span>}</td>
                  </tr>
                )
              }),
            ])}
          </tbody>
        </table>
      </div>
    </section>
  )
}
