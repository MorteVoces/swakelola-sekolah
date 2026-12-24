import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { GalatMuat } from '../../layout/GalatMuat'
import { aksiAda } from '../../layout/MenuAksi'
import { PilihBaris } from '../../layout/PilihBaris'
import { usePanduan } from '../../layout/panduan'
import { useSesi } from '../../auth/useSesi'
import { formatTanggal } from '../../lib/format'
import { useRab } from '../ahsp-rab/api-rab'
import { useProyek } from '../proyek/api'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { bacaAntreanHarian, bacaGagalHarian, hapusGagalHarian, kirimAntreanHarian, LABEL_CUACA, usePengawasan } from './api-pengawasan'
import { jumlahMinggu, mingguKe } from './progres-core'
import { hariIniIso, ringkasProgres, volumeKontrak } from './ringkas'
import { useCco } from '../cco/api-cco'
import { tanggalFoto } from './galeri-grup-core'
import { useFoto } from './api-foto'
import { daftarMingguHarian, kelengkapanHarian } from './harian-core'
import { useMaterialMutasi } from '../keuangan/api-keuangan'
import { FormHarian, type HasilHarian } from './FormHarian'
import type { ItemHarian } from './harian-form-core'

/** Jumlah laporan harian yang menunggu sinyal; ikut berubah saat antrean berubah. */
export function useAntreanHarian(): number {
  const [n, setN] = useState(() => bacaAntreanHarian().length)
  useEffect(() => {
    const segar = () => setN(bacaAntreanHarian().length)
    const kirim = () => void kirimAntreanHarian().then(segar)
    window.addEventListener('antrean-harian', segar)
    window.addEventListener('online', kirim)
    kirim()
    return () => {
      window.removeEventListener('antrean-harian', segar)
      window.removeEventListener('online', kirim)
    }
  }, [])
  return n
}

type ModeHarian = 'harian' | 'mingguan'
const kunciMode = (id: string) => `rs-mode-laporan:${id}`
const bacaMode = (id: string): ModeHarian => {
  try { return (localStorage.getItem(kunciMode(id)) ?? localStorage.getItem(`rs-harian-mode-${id}`)) === 'mingguan' ? 'mingguan' : 'harian' } catch { return 'harian' }
}
const LABEL_BAGIAN = { tenaga: 'tenaga', kegiatan: 'kegiatan', cuaca: 'cuaca', foto: 'foto' } as const

/** Laporan harian ala RumpakaSupervisor: saklar Harian/Mingguan; form di kiri, riwayat & kelengkapan di kanan. */
export function HalamanHarian() {
  const { id } = useParams()
  const proyekId = id!
  const qc = useQueryClient()
  const navigate = useNavigate()
  const panduan = usePanduan()
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const qP = useProyek(proyekId)
  const qR = useRab(proyekId)
  const qG = usePengawasan(proyekId)
  const qF = useFoto(proyekId)
  const antre = useAntreanHarian()
  const gagal = bacaGagalHarian().filter((g) => g.laporan.proyek_id === proyekId)
  const [, segarGagal] = useState(0)
  // Formulir selalu tampil (ala Rumpaka); kunci berubah saat dibuka ulang supaya isinya dimuat dari data terbaru.
  const [form, setForm] = useState<{ tanggal: string; salinDari?: string; n: number }>(() => ({ tanggal: hariIniIso(), n: 0 }))
  const [salinPilih, setSalinPilih] = useState('')
  // Tanggal yang sedang dibuka di formulir (bisa berpindah lewat tombol sebelum/berikutnya di dalam formulir).
  const [aktif, setAktif] = useState(form.tanggal)
  useEffect(() => setAktif(form.tanggal), [form.tanggal, form.n])
  const [pesan, setPesan] = useState<string | null>(null)
  const [sp, setSp] = useSearchParams()
  const modeUrl = sp.get('mode')
  const [mode, setModeState] = useState<ModeHarian>(() => (modeUrl === 'mingguan' || modeUrl === 'harian' ? modeUrl : bacaMode(proyekId)))
  const setMode = (m: ModeHarian) => { setModeState(m); try { localStorage.setItem(kunciMode(proyekId), m) } catch { /* abaikan */ } }
  useEffect(() => {
    if (modeUrl !== 'mingguan' && modeUrl !== 'harian') return
    try { localStorage.setItem(kunciMode(proyekId), modeUrl) } catch { /* abaikan */ }
  }, [modeUrl, proyekId])
  const boleh = bisa({ teamLeader: !!pengguna?.team_leader, jabatan }, 'isi_harian') || !!pengguna?.team_leader
  const logistik = useMaterialMutasi(proyekId).data ?? []
  const qC = useCco(proyekId)
  // Tombol + di dock membuka langsung form laporan hari ini
  const isiDariDock = sp.get('isi') === 'hari-ini'
  useEffect(() => {
    if (!isiDariDock || !boleh) return
    setPesan(null)
    setModeState('harian')
    setForm((f) => ({ tanggal: hariIniIso(), n: f.n + 1 }))
    setSp({}, { replace: true })
  }, [isiDariDock, boleh, setSp])

  if (qP.isLoading || qG.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat laporan harian" />
  if (!qP.data || !qG.data) return <GalatMuat teks="Laporan harian tidak bisa dimuat." />
  const proyek = qP.data.proyek
  const data = qG.data
  const hariIni = hariIniIso()
  const segarkan = () => qc.invalidateQueries({ queryKey: ['pengawasan', proyekId] })
  const urut = [...data.harian].sort((a, b) => b.tanggal.localeCompare(a.tanggal))
  const adaHariIni = data.harian.some((h) => h.tanggal === hariIni)
  const fotoPerTanggal = new Map<string, number>()
  for (const f of qF.data ?? []) { const t = tanggalFoto(f); fotoPerTanggal.set(t, (fotoPerTanggal.get(t) ?? 0) + 1) }
  const buka = (tanggal: string, salinDari?: string) => { setPesan(null); setModeState('harian'); setForm((f) => ({ tanggal, salinDari, n: f.n + 1 })) }
  const ring = qR.data?.komponen ? ringkasProgres(qR.data, data, proyek, hariIni, qC.data ? volumeKontrak(qC.data.cco, qC.data.item) : undefined) : null
  const itemHarian: ItemHarian[] = ring
    ? ring.item.map((i) => ({ id: i.id, menu_id: i.menu_id, uraian: i.uraian, satuan: i.satuan, volume: i.volume, bobot: i.bobot }))
    : (qR.data?.item ?? []).map((i) => ({ id: i.id, menu_id: i.menu_id, uraian: i.uraian, satuan: i.satuan, volume: Number(i.volume) || 0, bobot: 0 }))
  async function selesai(hasil: HasilHarian, tanggal: string) {
    setPesan(hasil === 'antre' ? 'Tersimpan di HP. Terkirim otomatis begitu ada sinyal.' : hasil === 'dihapus' ? `Laporan ${formatTanggal(tanggal)} dihapus.` : 'Laporan harian tersimpan.')
    if (hasil === 'terkirim') panduan('harian-tersimpan', proyekId)
    await segarkan()
    setForm((f) => ({ tanggal, n: f.n + 1 }))
  }

  function buangGagal(id: string, tanggal: string) {
    if (!window.confirm(`Buang laporan ${formatTanggal(tanggal)} yang gagal terkirim? Isinya hanya ada di perangkat ini dan tidak bisa dikembalikan.`)) return
    hapusGagalHarian(id)
    segarGagal((n) => n + 1)
  }

  const rekapHari = (h: (typeof urut)[number]) => ({
    orang: data.tenaga.filter((t) => t.laporan_id === h.id).reduce((s, t) => s + t.jumlah, 0),
    keg: data.kegiatan.filter((k) => k.laporan_id === h.id).length,
    foto: fotoPerTanggal.get(h.tanggal) ?? 0,
  })
  const hariPer = new Map(urut.map((h) => [h.id, h]))
  const riwayat = (
    <aside className="card space-y-2 lg:sticky lg:top-4">
      <h2 className="font-semibold">Riwayat & pratinjau</h2>
      {boleh && (
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" className="btn btn-sm" onClick={() => buka(hariIni)}>Laporan hari ini</button>
          {urut.length > 0 && (
            <>
              <div className="grow"><label className="label" htmlFor="hr-salin">Salin dari hari lain</label>
                <select id="hr-salin" className="input" value={salinPilih} onChange={(e) => setSalinPilih(e.target.value)}>
                  <option value="">Pilih tanggal</option>
                  {urut.map((h) => <option key={h.id} value={h.tanggal}>{formatTanggal(h.tanggal)}</option>)}
                </select></div>
              <button type="button" className="btn btn-sm" disabled={!salinPilih} onClick={() => { buka(aktif, salinPilih); setSalinPilih('') }}>Salin</button>
            </>
          )}
        </div>
      )}
      {boleh && <p className="form-ket">Salin mengisi tenaga, cuaca, jam kerja, dan alat ke tanggal yang sedang dibuka (bila belum ada laporannya).</p>}
      {urut.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada laporan harian.</p> : (
        <PilihBaris urut={urut.map((h) => h.id)} sebutan="laporan" label={(id) => `laporan ${formatTanggal(hariPer.get(id)!.tanggal)}`}
          aksi={(id) => {
            const h = hariPer.get(id)!
            return aksiAda(boleh && { label: 'Ubah', jalankan: () => buka(h.tanggal) }, { label: 'Cetak', jalankan: () => navigate(`/proyek/${proyekId}/cetak/harian/${h.tanggal}`) },
              boleh && !adaHariIni && h.tanggal !== hariIni && { label: 'Salin ke hari ini', jalankan: () => buka(hariIni, h.tanggal) })
          }}
          salin={{ kepala: ['Tanggal', 'Tenaga', 'Kegiatan', 'Foto', 'Cuaca siang'], baris: (id) => { const h = hariPer.get(id)!; const r = rekapHari(h); return [formatTanggal(h.tanggal), r.orang, r.keg, r.foto, h.cuaca_siang && LABEL_CUACA[h.cuaca_siang]] } }}>
        {(t) => (<>
        <div className="flex justify-end">{t.tombol(true)}</div>
        <ul className="space-y-2" aria-label="Riwayat laporan harian">
          {urut.map((h) => {
            const { orang, keg, foto } = rekapHari(h)
            const kl = kelengkapanHarian({ tenaga: orang, kegiatan: keg, cuaca: !!(h.cuaca_pagi || h.cuaca_siang || h.cuaca_sore), foto })
            return (
              <li key={h.id} {...t.baris(h.id, 'list-row space-y-1')} aria-current={h.tanggal === aktif ? 'date' : undefined}
                style={h.tanggal === aktif ? { outline: '2px solid var(--accent-primary)' } : undefined}>
                <div className="flex flex-wrap items-center gap-2">
                  {t.centangan(h.id)}<p className="font-semibold mr-auto">{formatTanggal(h.tanggal)}</p>
                  {kl.lengkap ? <span className="badge ok">Lengkap</span> : <span className="badge warn">Belum: {kl.kurang.map((k) => LABEL_BAGIAN[k]).join(', ')}</span>}
                </div>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {proyek.tanggal_mulai && <>Minggu ke-{mingguKe(proyek.tanggal_mulai, h.tanggal)} · </>}
                  <span className="num">{orang}</span> tenaga · <span className="num">{keg}</span> kegiatan · <span className="num">{foto}</span> foto
                  {h.cuaca_siang && <> · {LABEL_CUACA[h.cuaca_siang]}</>}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {boleh && <button type="button" className="btn btn-sm" onClick={() => buka(h.tanggal)}>Ubah</button>}
                  <Link to={`/proyek/${proyekId}/cetak/harian/${h.tanggal}`} className="btn btn-sm btn-ghost">Cetak</Link>
                  {boleh && !adaHariIni && h.tanggal !== hariIni && <button type="button" className="btn btn-sm btn-ghost" onClick={() => buka(hariIni, h.tanggal)}>Salin ke hari ini</button>}
                </div>
              </li>
            )
          })}
        </ul>
        </>)}
        </PilihBaris>
      )}
    </aside>
  )

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Laporan harian</h1>
        {antre > 0 && <span className="badge warn" role="status">{antre} laporan menunggu sinyal</span>}
        <div className="flex gap-1" role="group" aria-label="Tampilan laporan">
          {(['harian', 'mingguan'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} className={`seg-btn${mode === m ? ' is-active' : ''}`} onClick={() => setMode(m)}>
              {m === 'harian' ? 'Harian' : 'Mingguan'}
            </button>
          ))}
        </div>
        <Link to={`/proyek/${proyekId}/laporan`} className="btn btn-sm btn-ghost">Cetak laporan</Link>
      </div>
      {pesan && <p className="badge ok" role="status">{pesan}</p>}
      {gagal.map((g) => (
        <div key={g.laporan.id} className="list-row flex flex-wrap items-center gap-2 text-sm" role="alert">
          <span className="badge bad">Gagal terkirim</span>
          <span className="mr-auto">Laporan {formatTanggal(g.laporan.tanggal)} dari antrean ditolak: {g.pesan}</span>
          <button type="button" className="btn btn-sm" onClick={() => buangGagal(g.laporan.id, g.laporan.tanggal)}>Buang</button>
        </div>
      ))}

      {mode === 'mingguan' ? <DaftarMinggu proyekId={proyekId} boleh={boleh} /> : (
        <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_22rem] items-start">
          {boleh ? (
            <FormHarian key={`${form.tanggal}-${form.salinDari ?? ''}-${form.n}`} proyekId={proyekId} namaProyek={proyek.nama_sekolah}
              tanggal={form.tanggal} salinDari={form.salinDari} data={data} logistik={logistik} item={itemHarian}
              menu={(qR.data?.menu ?? []).map((m) => ({ id: m.id, nama: m.nama, urutan: m.urutan }))}
              onGantiTanggal={setAktif} onSelesai={(h, t) => void selesai(h, t)} />
          ) : <p className="card text-sm" style={{ color: 'var(--text-secondary)' }}>Laporan harian diisi Pengawas. Anda bisa melihat dan mencetaknya dari riwayat.</p>}
          {riwayat}
        </div>
      )}
    </section>
  )
}

/** Mode Mingguan: daftar minggu kontrak dengan rencana/realisasi kumulatif & deviasi. */
function DaftarMinggu({ proyekId, boleh }: { proyekId: string; boleh: boolean }) {
  const navigate = useNavigate()
  const qP = useProyek(proyekId)
  const qR = useRab(proyekId)
  const qG = usePengawasan(proyekId)
  const qC = useCco(proyekId)
  const p = qP.data?.proyek
  if (!p || !qG.data) return null
  if (!p.tanggal_mulai) return <p className="list-row text-sm" role="status">Isi tanggal mulai proyek supaya daftar minggu bisa dibuat.</p>
  const ring = qR.data?.komponen ? ringkasProgres(qR.data, qG.data, p, hariIniIso(), qC.data ? volumeKontrak(qC.data.cco, qC.data.item) : undefined) : null
  const minggu = daftarMingguHarian({
    mulai: p.tanggal_mulai, nMinggu: jumlahMinggu(p.durasi_hari ?? 120), hariIni: hariIniIso(),
    tanggalLaporan: qG.data.harian.map((h) => h.tanggal), rencana: ring?.rencana ?? [], realisasi: ring?.realisasi ?? [],
  })
  const persen = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('id-ID')}%`)
  const LABEL_STATUS = { selesai: 'Selesai', berjalan: 'Berjalan', akan: 'Akan datang' } as const
  const per = new Map(minggu.map((m) => [String(m.minggu), m]))
  return (
    <PilihBaris urut={minggu.map((m) => String(m.minggu))} sebutan="minggu" label={(id) => `minggu ke-${id}`}
      aksi={(id) => {
        const akan = per.get(id)!.status === 'akan'
        return aksiAda((boleh || !akan) && { label: boleh ? 'Isi' : 'Lihat', jalankan: () => navigate(`/proyek/${proyekId}/harian/minggu/${id}`) }, !akan && { label: 'Cetak', jalankan: () => navigate(`/proyek/${proyekId}/cetak/mingguan/${id}`) })
      }}
      salin={{ kepala: ['Minggu', 'Mulai', 'Selesai', 'Hari terisi', 'Rencana (%)', 'Realisasi (%)', 'Deviasi (%)', 'Status'], baris: (id) => { const m = per.get(id)!; return [m.minggu, formatTanggal(m.mulai), formatTanggal(m.selesai), m.hari, m.rencana, m.realisasi, m.deviasi, LABEL_STATUS[m.status]] } }}>
    {(t) => (<>
    <div className="flex justify-end">{t.tombol()}</div>
    <div className="card overflow-x-auto p-0">
      <table className="w-full text-sm" aria-label="Daftar minggu">
        <thead><tr>{t.kepala}<th className="p-2 text-left">Minggu</th><th className="p-2 text-left">Periode</th><th className="p-2 text-right">Hari terisi</th>
          <th className="p-2 text-right">Rencana</th><th className="p-2 text-right">Realisasi</th><th className="p-2 text-right">Deviasi</th><th className="p-2">Status</th><th className="p-2"><span className="sr-only">Aksi</span></th></tr></thead>
        <tbody>
          {minggu.map((m) => (
            <tr key={m.minggu} {...t.baris(String(m.minggu))} style={{ borderTop: '1px solid var(--border-subtle)' }}>
              {t.kotak(String(m.minggu))}
              <td className="p-2">Minggu ke-{m.minggu}</td><td className="p-2">{formatTanggal(m.mulai)} – {formatTanggal(m.selesai)}</td>
              <td className="p-2 num">{m.hari}</td><td className="p-2 num">{persen(m.rencana)}</td><td className="p-2 num">{persen(m.realisasi)}</td>
              <td className="p-2 num">{m.deviasi === null ? '—' : <span className={`badge ${m.deviasi < 0 ? 'warn' : 'ok'}`}>{m.deviasi > 0 ? '+' : ''}{persen(m.deviasi)}</span>}</td>
              <td className="p-2 text-center">{m.status === 'selesai' ? 'Selesai' : m.status === 'berjalan' ? <span className="badge ok">Berjalan</span> : 'Akan datang'}</td>
              <td className="p-2 text-right whitespace-nowrap">
                {(boleh || m.status !== 'akan') && (
                  <Link to={`/proyek/${proyekId}/harian/minggu/${m.minggu}`} className="btn btn-sm" aria-label={`${boleh ? 'Isi' : 'Lihat'} minggu ke-${m.minggu}`}>{boleh ? 'Isi' : 'Lihat'}</Link>
                )}
                {m.status !== 'akan' && <Link to={`/proyek/${proyekId}/cetak/mingguan/${m.minggu}`} className="btn btn-sm btn-ghost">Cetak</Link>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>)}
    </PilihBaris>
  )
}
