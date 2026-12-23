// Backup volume RAB (Perencana): kolom "Perhitungan" per item, diketik seperti rumus Excel (6,97 × 8,12 + 0,232 × 3,335),
// bisa beberapa baris dan bisa memakai koefisien besi. Begitu disimpan, volume item RAB = jumlah semua barisnya. Tanpa foto.
import { satuanTampil } from '../../lib/format'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useSesi } from '../../auth/useSesi'
import { useRab } from '../ahsp-rab/api-rab'
import { useProyek } from '../proyek/api'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { segmenPerItem, simpanBackup, simpanKeteranganVolume, useBackup } from './api-backup'
import { barisDariSegmen, barisTerisi, deviasiBackup, hitungSemuaBaris, perluNama, segmenDariBaris, teksBaris, type BarisHitung } from './backup-core'
import { IsianPerhitungan } from './IsianPerhitungan'

const fmt = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 })
/** Isi yang berarti saja, supaya menambah baris kosong tidak dianggap perubahan. */
const sidik = (b: BarisHitung[]) => JSON.stringify(b.filter(barisTerisi).map((x) => [x.nama.trim(), x.rumus.trim(), x.koef?.trim() ?? null]))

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
  const [draf, setDraf] = useState<Record<string, BarisHitung[]>>({})
  const [drafKet, setDrafKet] = useState<Record<string, string>>({})
  const [proses, setProses] = useState(false)
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null)
  const server = useMemo(() => segmenPerItem(qB.data ?? [], 'rencana'), [qB.data])

  if (qP.isLoading || qR.isLoading || qB.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat backup volume" />
  if (!qP.data || !qR.data) return <p className="list-row text-sm" role="alert">Backup volume tidak bisa dimuat.</p>

  const barisServer = (itemId: string) => barisDariSegmen(server.get(itemId) ?? [])
  const barisItem = (itemId: string) => draf[itemId] ?? barisServer(itemId)
  const items = qR.data.item
  const ketServer = (itemId: string) => items.find((i) => i.id === itemId)?.keterangan_volume ?? ''
  const barisKotor = Object.keys(draf).filter((k) => sidik(draf[k]) !== sidik(barisServer(k)))
  const ketKotor = Object.keys(drafKet).filter((k) => drafKet[k].trim() !== ketServer(k))
  const kotor = [...new Set([...barisKotor, ...ketKotor])]
  // Kolom keterangan baru muncul setelah database punya kolomnya.
  const adaKet = items.some((i) => i.keterangan_volume !== undefined)
  const sudah = items.filter((i) => barisItem(i.id).some(barisTerisi)).length

  async function simpan() {
    const salah = barisKotor.find((k) => hitungSemuaBaris(draf[k]).salah)
    if (salah) {
      const it = items.find((i) => i.id === salah)
      setPesan({ ok: false, teks: `Perhitungan "${it?.uraian ?? ''}" belum benar. Periksa isian yang ditandai.` })
      return
    }
    setProses(true); setPesan(null)
    const kirim = new Map(barisKotor.map((k) => [k, draf[k]]))
    const kirimKet = new Map(ketKotor.map((k) => [k, drafKet[k]]))
    // Hanya draf yang terkirim (nilai yang sama) yang dibuang; isian baru selama menyimpan tetap.
    const buang = (keys: string[]) => {
      setDraf((cur) => Object.fromEntries(Object.entries(cur).filter(([k, v]) => !(keys.includes(k) && kirim.get(k) === v))))
      setDrafKet((cur) => Object.fromEntries(Object.entries(cur).filter(([k, v]) => !(keys.includes(k) && kirimKet.get(k) === v))))
    }
    let ok = 0
    try {
      for (const itemId of kotor) {
        const baris = kirim.get(itemId)
        const ket = kirimKet.get(itemId)
        if (baris) await simpanBackup(proyekId, itemId, 'rencana', segmenDariBaris(baris))
        if (ket !== undefined) await simpanKeteranganVolume(proyekId, itemId, ket.trim())
        ok++
      }
      buang(kotor)
      await qc.invalidateQueries({ queryKey: ['backup', proyekId] })
      await qc.invalidateQueries({ queryKey: ['rab', proyekId] })
      setPesan({ ok: true, teks: `${ok} item tersimpan.` })
    } catch (e) {
      buang(kotor.slice(0, ok))
      await qc.invalidateQueries({ queryKey: ['backup', proyekId] })
      await qc.invalidateQueries({ queryKey: ['rab', proyekId] })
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
        Ketik perhitungan dengan angka, + − × : dan kurung, mis. <span className="num">6,97 × 8,12 + 0,232 × 3,335</span>. Tombol + menambah baris di bawahnya; semua baris dijumlahkan. Nama baris terisi otomatis dan bisa diganti, mis. L1 atau P1. Untuk besi, tekan Besi, isi panjang total dalam meter, lalu pilih atau ketik koefisiennya. Begitu disimpan, volume item RAB mengikuti hasilnya. Kosongkan bila volume diketik langsung di RAB.
      </p>
      {!rabDraf && <p className="list-row text-sm" role="status">{qR.data.proyek.status_rab === 'draf' ? 'RAB sedang menunggu dicek; backup volume hanya bisa dilihat. Tarik kembali RAB di halaman RAB untuk mengubahnya.' : 'RAB sudah terkunci; backup volume hanya bisa dilihat. Buka kunci RAB dulu untuk mengubahnya.'}</p>}
      <div className="grid gap-3 grid-cols-2">
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Item</p><p className="angka-sedang num">{items.length}</p></div>
        <div className="card"><p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Sudah dihitung</p><p className="angka-sedang num">{sudah}</p></div>
      </div>
      {pesan && <p className={pesan.ok ? 'text-sm' : 'field-error'} role={pesan.ok ? 'status' : 'alert'}>{pesan.teks}</p>}
      <div className="card overflow-x-auto p-0">
        <table className="tabel tabel-rupiah tabel-isian w-full text-sm" style={{ minWidth: adaKet ? 1100 : 980 }}>
          <thead>
            <tr>
              <th className="kiri" style={{ width: adaKet ? '18%' : '28%' }}>Uraian pekerjaan</th>
              <th className="kiri">Nama dan perhitungan</th>
              <th style={{ width: adaKet ? '5%' : '6%' }}>Satuan</th>
              <th style={{ width: adaKet ? '8%' : '10%' }}>Volume RAB</th>
              <th style={{ width: adaKet ? '8%' : '10%' }}>Volume backup</th>
              <th style={{ width: adaKet ? '8%' : '9%' }}>Deviasi</th>
              {adaKet && <th className="kiri" style={{ width: '15%' }}>Keterangan</th>}
            </tr>
          </thead>
          <tbody>
            {menu.map((m) => [
              <tr key={m.id} className="baris-ruang"><td colSpan={adaKet ? 7 : 6} className="kiri">{m.nama}</td></tr>,
              ...items.filter((i) => i.menu_id === m.id).sort((a, b) => a.urutan - b.urutan).map((i) => {
                const baris = barisItem(i.id)
                const h = hitungSemuaBaris(baris)
                const vRab = Number(i.volume)
                const vBackup = h.nilai ?? vRab
                const dev = deviasiBackup(vRab, vBackup)
                return (
                  <tr key={i.id} aria-label={i.uraian}>
                    <td className="kiri" style={{ overflowWrap: 'anywhere' }}>{i.uraian}</td>
                    <td className="kiri">
                      {boleh
                        ? <IsianPerhitungan uraian={i.uraian} satuan={satuanTampil(i.satuan)} baris={baris} disabled={proses} onUbah={(b) => setDraf({ ...draf, [i.id]: b })} />
                        : baris.length ? baris.map((b, n) => <span key={n} className="num block py-1">{perluNama(baris) && `${b.nama}: `}{teksBaris(b)}</span>) : '—'}
                    </td>
                    <td>{satuanTampil(i.satuan)}</td>
                    <td>{fmt(vRab)}</td>
                    <td data-testid="vol-backup">
                      {fmt(vBackup)}{h.nilai === null && <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>dari RAB</span>}
                    </td>
                    <td>{dev === 0 ? '0' : <span className={`badge ${dev > 0 ? 'ok' : 'warn'}`}>{dev > 0 ? '+' : ''}{fmt(dev)}</span>}</td>
                    {adaKet && (
                      <td className="kiri">
                        {boleh ? (
                          <textarea aria-label={`Keterangan ${i.uraian}`} className="input" rows={2} style={{ minHeight: 0 }} maxLength={500} placeholder="Catatan cara menghitung"
                            value={drafKet[i.id] ?? ketServer(i.id)} disabled={proses} onChange={(e) => setDrafKet({ ...drafKet, [i.id]: e.target.value })} />
                        ) : <span className="block whitespace-pre-wrap" style={{ overflowWrap: 'anywhere' }}>{ketServer(i.id) || '—'}</span>}
                      </td>
                    )}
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
