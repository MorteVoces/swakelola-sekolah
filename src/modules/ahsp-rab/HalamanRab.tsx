import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useSesi } from '../../auth/useSesi'
import { KATEGORI_MENU, type KategoriMenu, type RabItem, type RabMenu } from '../../lib/db-types'
import { formatRupiah, parseRupiah } from '../../lib/format'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { hitungRab } from './ahsp-core'
import { bulatkan, formatDes, keTeksDb, parseDesKetik } from './desimal'
import { useAhsp, useDaerahTahun, usePustaka, type AhspLengkap } from './api-pustaka'
import { bukaKembaliRab, imporRab, hapusItem, hapusMenu, pindahUrutan, sahkanRab, simpanItem, simpanMenu, simpanPengaturan, useRab, type DataRab } from './api-rab'
import { PilihAhsp } from './PilihAhsp'
import { PanelImpor } from './PanelImpor'
import { parseRab } from './excel-core'
import { bacaSheetPintar, tulisRabXlsx, unduhBuffer } from './excel-io'
import { adaKepalaRab, parseRabPintar, ringkasImporPintar } from './impor-pintar'
import { namaFileDokumen } from '../dokumen/nama-file'
import { keBarisRab } from './rab-data'
import { usePengawasan } from '../pengawasan/api-pengawasan'
import { useProyek } from '../proyek/api'
import { JENIS_PEKERJAAN, kelompokItem, susunHierarki } from './kelompok-core'
import { analisaTerpakai, LABEL_JENIS_ANALISA } from './analisa-core'
import { useBackup } from '../cco/api-backup'
import { useToast } from '../../layout/Toast'
import { usePanduan } from '../../layout/panduan'

export const LABEL_KATEGORI: Record<KategoriMenu, string> = {
  persiapan: 'Persiapan',
  bangun_baru: 'Bangun baru',
  rehabilitasi: 'Rehabilitasi',
  perabot: 'Perabot',
}

const rp = (n: bigint | null) => (n === null ? '—' : formatRupiah(Number(n)))

function IkonPanah({ arah }: { arah: 'naik' | 'turun' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <path d={arah === 'naik' ? 'M12 19V5M5 12l7-7 7 7' : 'M12 5v14M5 12l7 7 7-7'} />
    </svg>
  )
}
function IkonHapus() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
}

export function HalamanRab() {
  const { id } = useParams()
  const proyekId = id!
  const qc = useQueryClient()
  const q = useRab(proyekId)
  const qBackup = useBackup(proyekId)
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const qAhsp = useAhsp()
  const daftarPustaka = usePustaka().data ?? []
  const qG = usePengawasan(proyekId)
  const qP = useProyek(proyekId)
  const [galat, setGalat] = useState<string | null>(null)
  const [ubahHarga, setUbahHarga] = useState(false)

  if (q.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat RAB" />
  if (!q.data) return <p className="list-row text-sm" role="alert">RAB tidak bisa dimuat.</p>
  const data = q.data
  const draf = data.proyek.status_rab === 'draf'
  const hak = bisa({ teamLeader: !!pengguna?.team_leader, jabatan }, 'kelola_rab') || !!pengguna?.team_leader
  const bolehUbah = hak && draf
  const segarkan = () => qc.invalidateQueries({ queryKey: ['rab', proyekId] })
  // AHSP yang boleh dipakai proyek: pustaka acuannya + pustaka Custom (RAB lama tanpa acuan: semua)
  const acuan = data.pengaturan?.pustaka_id ?? null
  const custom = new Set(daftarPustaka.filter((x) => x.jenis === 'custom').map((x) => x.id))
  const ahsp = (qAhsp.data ?? []).filter((a) => !acuan || a.pustaka_id === acuan || custom.has(a.pustaka_id))
  const namaAcuan = daftarPustaka.find((x) => x.id === acuan)?.nama
  const jalankan = async (f: () => Promise<void>): Promise<boolean> => {
    setGalat(null)
    try {
      await f()
      await segarkan()
      return true
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal menyimpan')
      return false
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h1 className="text-lg font-semibold">RAB · {data.proyek.nama_sekolah}</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            <span className={`badge ${draf ? 'warn' : 'ok'}`}>{draf ? 'Draf' : 'Disahkan'}</span>
            {data.pengaturan && <> · Harga {data.pengaturan.daerah} {data.pengaturan.tahun}</>}
            {namaAcuan && <> · Pustaka {namaAcuan}</>}
            {bolehUbah && data.pengaturan && !ubahHarga && (
              <button type="button" className="btn btn-sm btn-ghost ml-1" aria-label="Ubah daerah harga" onClick={() => setUbahHarga(true)}>Ubah</button>
            )}
          </p>
        </div>
        <Link to={`/proyek/${proyekId}/kebutuhan`} className="btn btn-sm btn-ghost">Kebutuhan material</Link>
        <Link to={`/proyek/${proyekId}/rab/backup`} className="btn btn-sm btn-ghost">Backup volume</Link>
        <Link to={`/proyek/${proyekId}/cetak/rab`} className="btn btn-sm btn-ghost">Cetak RAB</Link>
        <button type="button" className="btn btn-sm btn-ghost"
          onClick={() => void jalankan(async () => unduhBuffer(await tulisRabXlsx(data, {
            kodeAhsp: new Map((qAhsp.data ?? []).map((a) => [a.id, a.kode])), jadwal: qG.data?.jadwal ?? [],
            tanggalMulai: qP.data?.proyek.tanggal_mulai ?? null, durasiHari: qP.data?.proyek.durasi_hari ?? null,
          }), namaFileDokumen('RAB', data.proyek.nama_sekolah).replace(/\.pdf$/, '.xlsx')))}>
          Ekspor Excel lengkap
        </button>
        <Link to={`/proyek/${proyekId}`} className="btn btn-sm">Kembali ke proyek</Link>
      </div>
      {galat && <p className="field-error" role="alert">{galat}</p>}
      {bolehUbah && data.pengaturan && data.menu.length === 0 && (
        <div className="card space-y-2">
          <p className="text-sm">RAB masih kosong. Isi manual di bawah, impor dari template Excel, atau impor pintar dari file RAB perencana (judul A/B, sub-judul I/II, kolom Uraian–Volume–Satuan–Harga).</p>
          {qAhsp.isLoading || !qAhsp.data ? (
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Memuat pustaka AHSP…</p>
          ) : (
            <PanelImpor label="RAB" sheet="RAB" parse={(rows) => parseRab(rows, new Set(ahsp.map((a) => a.kode)))}
              ringkasan={(d) => `${d.menu.length} menu, ${d.item.length} baris`}
              simpan={async (d) => { await imporRab(proyekId, d); await segarkan() }} />
          )}
          {qAhsp.data && (
            <PanelImpor label="RAB perencana (impor pintar)" labelTombol="Impor pintar" tanpaTemplate sheet="RAB"
              baca={(f) => bacaSheetPintar(f, adaKepalaRab)}
              parse={(rows) => { const r = parseRabPintar(rows, ahsp); return { data: r.data, galat: r.galat } }}
              ringkasan={(d) => ringkasImporPintar(d, LABEL_KATEGORI)}
              simpan={async (d) => { await imporRab(proyekId, d); await segarkan() }} />
          )}
        </div>
      )}
      {bolehUbah && data.pengaturan && ubahHarga && (
        <Pengaturan proyekId={proyekId} boleh awal={data.pengaturan} onBatal={() => setUbahHarga(false)}
          onSimpan={(d, t, pk) => { setUbahHarga(false); void jalankan(() => simpanPengaturan(proyekId, d, t, pk)) }} />
      )}
      {!data.pengaturan ? (
        <Pengaturan proyekId={proyekId} boleh={bolehUbah} onSimpan={(d, t, pk) => jalankan(() => simpanPengaturan(proyekId, d, t, pk))} />
      ) : (
        <IsiRab data={data} ahsp={ahsp} sumber={(a) => (custom.has(a.pustaka_id) ? 'custom' : 'resmi')} bolehUbah={bolehUbah}
          dariBackup={new Set((qBackup.data ?? []).filter((x) => x.jenis === 'rencana').map((x) => x.rab_item_id))} bolehSahkan={hak && draf} bolehBuka={!draf && !!pengguna?.team_leader} jalankan={jalankan}
          ambilTerbaru={async () => {
            const r = await q.refetch()
            if (r.error || !r.data) throw new Error('Tidak bisa memuat RAB terbaru. Periksa sinyal lalu coba lagi.')
            return r.data
          }} />
      )}
    </section>
  )
}

function Pengaturan({ boleh, awal, onSimpan, onBatal }: {
  proyekId: string
  boleh: boolean
  awal?: { daerah: string; tahun: number; pustaka_id: string | null }
  onSimpan: (daerah: string, tahun: number, pustakaId: string | null) => void
  onBatal?: () => void
}) {
  const qDt = useDaerahTahun()
  const dt = qDt.data ?? []
  const acuan = (usePustaka().data ?? []).filter((x) => x.jenis === 'acuan')
  const [pustakaId, setPustakaId] = useState(awal?.pustaka_id ?? '')
  const pustakaTerpilih = pustakaId || acuan[0]?.id || ''
  const [daerah, setDaerah] = useState(awal?.daerah ?? dt[0]?.daerah ?? '')
  const [tahun, setTahun] = useState(String(awal?.tahun ?? dt[0]?.tahun ?? new Date().getFullYear()))
  const [disentuh, setDisentuh] = useState(false)
  const pertama = qDt.data?.[0]
  useEffect(() => {
    // Daftar daerah sering datang setelah form tampil: isi pilihan pertama selama pengguna belum mengetik
    if (awal || disentuh || !pertama) return
    setDaerah(pertama.daerah)
    setTahun(String(pertama.tahun))
  }, [awal, disentuh, pertama])
  return (
    <div className="card space-y-3">
      <p className="text-sm">
        {awal ? 'Ganti daerah atau tahun harga. Harga semua baris dihitung ulang dari pustaka.' : 'Pilih daerah dan tahun harga untuk RAB ini.'}
      </p>
      {!awal && boleh && (
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Setelah disimpan, RAB bisa diisi manual atau diimpor dari Excel.
        </p>
      )}
      {!awal && boleh && qDt.data && qDt.data.length === 0 && (
        <p className="text-sm" role="status">
          Belum ada harga dasar di pustaka. Impor sumber daya dulu di <Link to="/pustaka" className="underline" style={{ color: 'var(--accent-primary)' }}>Pustaka AHSP</Link> agar harga RAB terisi.
        </p>
      )}
      {boleh ? (
        <div className="flex flex-wrap gap-2 items-end">
          <div>
            <label className="label" htmlFor="rab-daerah">Daerah harga</label>
            <input id="rab-daerah" className="input" list="rab-daerah-list" value={daerah} onChange={(e) => { setDisentuh(true); setDaerah(e.target.value) }} />
            <datalist id="rab-daerah-list">{[...new Set(dt.map((d) => d.daerah))].map((d) => <option key={d} value={d} />)}</datalist>
          </div>
          {acuan.length > 0 && (
            <div>
              <label className="label" htmlFor="rab-pustaka">Pustaka acuan</label>
              <select id="rab-pustaka" className="input" value={pustakaTerpilih} onChange={(e) => setPustakaId(e.target.value)}>
                {acuan.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="rab-tahun">Tahun</label>
            <input id="rab-tahun" className="input num w-24" inputMode="numeric" value={tahun} onChange={(e) => { setDisentuh(true); setTahun(e.target.value) }} />
          </div>
          <button type="button" className="btn btn-primary" disabled={!daerah.trim() || !/^\d{4}$/.test(tahun)}
            onClick={() => onSimpan(daerah.trim(), Number(tahun), pustakaTerpilih || null)}>Simpan</button>
          {onBatal && <button type="button" className="btn" onClick={onBatal}>Batal</button>}
        </div>
      ) : (
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Menunggu perencana memilihnya.</p>
      )}
    </div>
  )
}

function IsiRab({ data, ahsp, sumber, bolehUbah, dariBackup, bolehSahkan, bolehBuka, jalankan, ambilTerbaru }: {
  data: DataRab
  /** Item yang volumenya dihitung dari backup volume rencana (tidak diketik langsung). */
  dariBackup: Set<string>
  ahsp: AhspLengkap[]
  sumber: (a: AhspLengkap) => 'resmi' | 'custom'
  bolehUbah: boolean
  bolehSahkan: boolean
  bolehBuka: boolean
  jalankan: (f: () => Promise<void>) => Promise<boolean>
  /** Data RAB langsung dari server, untuk konfirmasi pengesahan dengan total terbaru. */
  ambilTerbaru: () => Promise<DataRab>
}) {
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [galatVol, setGalatVol] = useState<Record<string, string>>({})
  const toast = useToast()
  const panduan = usePanduan()
  const tanpa = (id: string) => (s: Record<string, string>) => { const { [id]: _, ...lain } = s; return lain }
  /** Simpan sebaris lalu tawarkan Urungkan (2 detik) yang menulis kembali baris aslinya. */
  async function simpanSebaris(i: RabItem, label: string, ubah: Partial<RabItem>, bersihkan: () => void) {
    const ok = await jalankan(() => simpanItem({ ...i, volume: String(i.volume), ...ubah } as Parameters<typeof simpanItem>[0]))
    if (!ok) return
    toast.tampilkan({ teks: `${label} ${i.uraian} tersimpan`, aksi: { label: 'Urungkan', jalankan: () => { bersihkan(); void jalankan(() => simpanItem({ ...i, volume: String(i.volume) })) } } })
  }
  const [tambah, setTambah] = useState<{ menu: string; jenis: 'ahsp' | 'lumpsum' } | null>(null)
  const [menuBaru, setMenuBaru] = useState(false)
  const [ganti, setGanti] = useState<string | null>(null)
  const [lihat, setLihat] = useState<string | null>(null)
  const ahspPer = new Map(ahsp.map((a) => [a.id, a]))
  const analisaPer = useMemo(() => {
    const m = new Map<string, ReturnType<typeof analisaTerpakai>[number]>()
    for (const a of analisaTerpakai(data.item, data.komponen)) for (const id of a.itemIds) m.set(id, a)
    return m
  }, [data.item, data.komponen])
  const [draftHarga, setDraftHarga] = useState<Record<string, string>>({})
  const [draftKelompok, setDraftKelompok] = useState<Record<string, string>>({})
  const [aturKelompok, setAturKelompok] = useState(false)

  const baris = useMemo(() => {
    const b = keBarisRab(data.item, data.komponen)
    return b.map((x) => {
      const t = draft[x.id] !== undefined ? parseDesKetik(draft[x.id]) : null
      const d = t === null ? null : bulatkan(t, 4)
      return d !== null && d >= 0n ? { ...x, volume: d } : x
    })
  }, [data, draft])
  const hasil = useMemo(() => hitungRab(baris), [baris])
  const hasilPer = new Map(hasil.baris.map((h) => [h.id, h]))
  const hierarki = useMemo(() => susunHierarki(data.menu, data.item), [data.menu, data.item])

  function kirimVolume(i: RabItem) {
    const teks = draft[i.id]
    if (teks === undefined) return
    const t = parseDesKetik(teks)
    // Volume disimpan 4 desimal; bulatkan di sini supaya hitungan di layar sama dengan yang tersimpan.
    const d = t === null ? null : bulatkan(t, 4)
    if (d === null || d < 0n) return setGalatVol((s) => ({ ...s, [i.id]: 'Volume tidak terbaca' }))
    setGalatVol((s) => {
      const { [i.id]: _, ...lain } = s
      return lain
    })
    void simpanSebaris(i, 'Volume', { volume: keTeksDb(d) } as Partial<RabItem>, () => setDraft(tanpa(i.id)))
  }

  function kirimHarga(i: RabItem) {
    const teks = draftHarga[i.id]
    if (teks === undefined) return
    const n = parseRupiah(teks)
    if (n === null || n < 0) return setGalatVol((s) => ({ ...s, [`h-${i.id}`]: 'Harga tidak terbaca' }))
    setGalatVol((s) => { const { [`h-${i.id}`]: _, ...lain } = s; return lain })
    if (n !== i.harga_manual) void simpanSebaris(i, 'Harga', { harga_manual: n }, () => setDraftHarga(tanpa(i.id)))
  }
  function kirimKelompok(i: RabItem) {
    const teks = draftKelompok[i.id]
    if (teks === undefined) return
    const k = teks.trim().slice(0, 80)
    if (k !== kelompokItem(i)) void simpanSebaris(i, 'Kelompok', { kelompok: k }, () => setDraftKelompok(tanpa(i.id)))
  }
  const namaKelompok = [...new Set([...JENIS_PEKERJAAN.map(([n]) => n), ...data.item.map((i) => i.kelompok ?? '').filter(Boolean)])]

  const urutanBerikut = (menuId: string) => Math.max(0, ...data.item.filter((i) => i.menu_id === menuId).map((i) => i.urutan)) + 1

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-3">
        <span className="font-semibold">Total RAB</span>
        <span className="num text-lg font-semibold ml-auto" data-testid="total-rab">{formatRupiah(Number(hasil.total))}</span>
        {!hasil.lengkap && <span className="badge warn">Belum lengkap</span>}
        {bolehUbah && (
          <label className="w-full inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={aturKelompok} onChange={(e) => setAturKelompok(e.target.checked)} /> Atur kelompok pekerjaan
          </label>
        )}
        <datalist id="rab-kelompok">{namaKelompok.map((n) => <option key={n} value={n} />)}</datalist>
        {bolehSahkan && (
          <div className="w-full flex flex-wrap items-center gap-2 justify-end">
            {!hasil.lengkap && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum bisa disahkan: masih ada harga dasar yang belum ada.</p>}
            {data.item.length === 0 && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum bisa disahkan: RAB masih kosong.</p>}
            <button type="button" className="btn btn-primary" disabled={!hasil.lengkap || data.item.length === 0}
              onClick={() => void (async () => {
                let baru: DataRab
                try {
                  baru = await ambilTerbaru()
                } catch (e) {
                  return void jalankan(async () => { throw e })
                }
                const h = hitungRab(keBarisRab(baru.item, baru.komponen))
                if (!h.lengkap) {
                  return void jalankan(async () => { throw new Error('Pustaka berubah: masih ada harga dasar yang belum ada. Periksa RAB lagi.') })
                }
                const pesan = `Sahkan RAB senilai ${formatRupiah(Number(h.total))}? Setelah disahkan, RAB dikunci: koefisien dan harga dibekukan, perubahan hanya lewat CCO atau dibuka kembali oleh Team Leader.`
                if (window.confirm(pesan)) void jalankan(() => sahkanRab(data.proyek.id)).then((ok) => { if (ok) panduan('rab-disahkan', data.proyek.id) })
              })()}>Sahkan RAB</button>
          </div>
        )}
        {bolehBuka && (
          <div className="w-full flex justify-end">
            <button type="button" className="btn"
              onClick={() => {
                if (window.confirm('Buka kembali RAB? Status kembali ke Draf dan harga akan mengikuti pustaka terbaru.')) void jalankan(() => bukaKembaliRab(data.proyek.id))
              }}>Buka kembali RAB</button>
          </div>
        )}
      </div>

      {[...data.menu].sort((a, b) => a.urutan - b.urutan).map((m) => {
        const isi = baris.filter((b) => b.menu_id === m.id)
        return (
          <article key={m.id} className="card space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold mr-auto">{LABEL_KATEGORI[m.kategori]} · {m.nama} ({m.jumlah} {m.satuan})</h2>
              {bolehUbah && (
                <>
                  <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Naikkan menu ${m.nama}`} onClick={() => void jalankan(() => pindahUrutan(data.menu, m.id, -1, 'rab_menu'))}><IkonPanah arah="naik" /></button>
                  <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Turunkan menu ${m.nama}`} onClick={() => void jalankan(() => pindahUrutan(data.menu, m.id, 1, 'rab_menu'))}><IkonPanah arah="turun" /></button>
                  <button type="button" className="btn btn-icon btn-sm btn-ghost btn-danger" aria-label={`Hapus menu ${m.nama}`}
                    onClick={() => { if (window.confirm(`Hapus menu ${m.nama} beserta semua barisnya?`)) void jalankan(() => hapusMenu(m.id)) }}><IkonHapus /></button>
                </>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'var(--bg-table-head)' }}>
                    <th className="p-2 text-left">No</th><th className="p-2 text-left">Uraian</th><th className="p-2 text-right">Volume</th><th className="p-2">Sat</th>
                    <th className="p-2 text-right">Harga satuan</th><th className="p-2 text-right">Jumlah</th><th className="p-2 text-right">Bobot</th>
                    {bolehUbah && <th className="p-2"><span className="sr-only">Aksi</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {(hierarki.find((h) => h.menu.id === m.id)?.kelompok ?? []).flatMap((k) => [
                    <tr key={`k-${k.nama}`} style={{ borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-table-head)' }}>
                      <td className="p-2 font-semibold">{k.nomor}</td>
                      <td className="p-2 font-semibold" colSpan={4}>{k.nama}</td>
                      <td className="p-2 num font-semibold">{rp(k.baris.reduce((s2, x) => s2 + (hasilPer.get(x.id)?.jumlah ?? 0n), 0n))}</td>
                      <td colSpan={bolehUbah ? 2 : 1} />
                    </tr>,
                    ...k.baris.flatMap((it, n) => {
                    const b = isi.find((x) => x.id === it.id)!
                    const h = hasilPer.get(b.id)!
                    const g = galatVol[b.id]
                    const gh = galatVol[`h-${b.id}`]
                    const lumpsum = it.harga_manual !== null
                    return [
                      <tr key={b.id} aria-label={b.uraian} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                        <td className="p-2">{n + 1}</td>
                        <td className="p-2" style={{ overflowWrap: 'anywhere' }}>
                          {b.uraian}
                          {h.kurang.length > 0 && <div><span className="badge warn">Harga belum ada: {h.kurang.join(', ')}</span></div>}
                          <div className="flex flex-wrap items-center gap-1 mt-0.5">
                            {lumpsum ? <span className="badge">Lumpsum</span>
                              : it.ahsp_id && ahspPer.get(it.ahsp_id) ? <span className={`badge ${sumber(ahspPer.get(it.ahsp_id)!) === 'custom' ? 'warn' : 'ok'}`}>{sumber(ahspPer.get(it.ahsp_id)!) === 'custom' ? 'Custom' : 'Resmi'}</span> : null}
                            {!lumpsum && <button type="button" className="btn btn-sm btn-ghost" aria-label={`Lihat analisa ${b.uraian}`} aria-expanded={lihat === b.id} onClick={() => setLihat(lihat === b.id ? null : b.id)}>Analisa</button>}
                            {bolehUbah && !lumpsum && <button type="button" className="btn btn-sm btn-ghost" aria-label={`Ganti analisa ${b.uraian}`} onClick={() => setGanti(ganti === b.id ? null : b.id)}>Ganti analisa</button>}
                          </div>
                          {bolehUbah && aturKelompok && (
                            <div className="mt-1">
                              <input aria-label={`Kelompok ${b.uraian}`} className="input" list="rab-kelompok" value={draftKelompok[b.id] ?? kelompokItem(it)}
                                onChange={(e) => setDraftKelompok((s2) => ({ ...s2, [b.id]: e.target.value }))} onBlur={() => kirimKelompok(it)} />
                            </div>
                          )}
                        </td>
                        <td className="p-2 num">
                          {dariBackup.has(b.id) ? (
                            <Link to={`/proyek/${data.proyek.id}/rab/backup`} aria-label={`Volume ${b.uraian} dari backup volume`} title="Volume dihitung dari backup volume; ubah di sana">
                              {formatDes(b.volume)} <span className="badge">backup</span>
                            </Link>
                          ) : bolehUbah ? (
                            <>
                              <input aria-label={`Volume ${b.uraian}`} className={`input num w-24${g ? ' input-error' : ''}`} inputMode="decimal"
                                aria-describedby={g ? `vol-galat-${b.id}` : undefined}
                                value={draft[b.id] ?? formatDes(b.volume)}
                                onChange={(e) => setDraft((s2) => ({ ...s2, [b.id]: e.target.value }))}
                                onBlur={() => kirimVolume(it)} />
                              {g && <p id={`vol-galat-${b.id}`} className="field-error">{g}</p>}
                            </>
                          ) : formatDes(b.volume)}
                        </td>
                        <td className="p-2 text-center">{b.satuan}</td>
                        <td className="p-2 num">
                          {bolehUbah && lumpsum ? (
                            <>
                              <input aria-label={`Harga satuan ${b.uraian}`} className={`input num w-32${gh ? ' input-error' : ''}`} inputMode="numeric"
                                aria-describedby={gh ? `harga-galat-${b.id}` : undefined}
                                value={draftHarga[b.id] ?? formatRupiah(it.harga_manual ?? 0).replace(/^Rp\s?/, '')}
                                onChange={(e) => setDraftHarga((s2) => ({ ...s2, [b.id]: e.target.value }))}
                                onBlur={() => kirimHarga(it)} />
                              {gh && <p id={`harga-galat-${b.id}`} className="field-error">{gh}</p>}
                            </>
                          ) : rp(h.hargaSatuan)}
                        </td>
                        <td className="p-2 num">{rp(h.jumlah)}</td>
                        <td className="p-2 num">{formatDes(hasil.bobot[b.id], 2)}%</td>
                        {bolehUbah && (
                          <td className="p-2 whitespace-nowrap">
                            <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Naikkan ${b.uraian}`} onClick={() => void jalankan(() => pindahUrutan(data.item.filter((i) => i.menu_id === m.id), b.id, -1, 'rab_item'))}><IkonPanah arah="naik" /></button>
                            <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Turunkan ${b.uraian}`} onClick={() => void jalankan(() => pindahUrutan(data.item.filter((i) => i.menu_id === m.id), b.id, 1, 'rab_item'))}><IkonPanah arah="turun" /></button>
                            <button type="button" className="btn btn-icon btn-sm btn-ghost btn-danger" aria-label={`Hapus ${b.uraian}`}
                              onClick={() => { if (window.confirm(`Hapus baris ${b.uraian}?`)) void jalankan(() => hapusItem(b.id)) }}><IkonHapus /></button>
                          </td>
                        )}
                      </tr>,
                      ...(lihat === b.id && analisaPer.get(b.id) ? [
                        <tr key={`${b.id}-analisa`}><td colSpan={bolehUbah ? 8 : 7} className="p-2">
                          <PanelAnalisa a={analisaPer.get(b.id)!} judul={b.uraian} kode={it.ahsp_id ? ahspPer.get(it.ahsp_id)?.kode : undefined}
                            ubahKe={it.ahsp_id && ahspPer.get(it.ahsp_id) ? `/pustaka/${ahspPer.get(it.ahsp_id)!.pustaka_id}` : undefined} />
                        </td></tr>,
                      ] : []),
                      ...(ganti === b.id ? [
                        <tr key={`${b.id}-ganti`}><td colSpan={bolehUbah ? 8 : 7} className="p-2">
                          <PilihAhsp ahsp={ahsp} sumber={sumber} onBatal={() => setGanti(null)}
                            onPilih={(a) => { setGanti(null); void jalankan(() => simpanItem({ ...it, volume: String(it.volume), ahsp_id: a.id, uraian: a.uraian, satuan: a.satuan, harga_manual: null })) }} />
                        </td></tr>,
                      ] : []),
                    ]
                  }),
                  ])}
                  <tr style={{ borderTop: '1px solid var(--border-subtle)' }}>
                    <td className="p-2 font-semibold" colSpan={5}>Subtotal {m.nama}</td>
                    <td className="p-2 num font-semibold" data-testid={`subtotal-${m.id}`}>{formatRupiah(Number(hasil.perMenu[m.id] ?? 0n))}</td>
                    <td colSpan={bolehUbah ? 2 : 1} />
                  </tr>
                </tbody>
              </table>
            </div>
            {bolehUbah && (tambah?.menu === m.id ? (
              tambah.jenis === 'ahsp' ? (
                <PilihAhsp ahsp={ahsp} sumber={sumber} onBatal={() => setTambah(null)}
                  onPilih={(a) => { setTambah(null); void jalankan(() => simpanItem({ proyek_id: m.proyek_id, menu_id: m.id, urutan: urutanBerikut(m.id), ahsp_id: a.id, uraian: a.uraian, satuan: a.satuan, volume: '0', harga_manual: null })) }} />
              ) : (
                <FormLumpsum onBatal={() => setTambah(null)}
                  onSimpan={(l) => { setTambah(null); void jalankan(() => simpanItem({ proyek_id: m.proyek_id, menu_id: m.id, urutan: urutanBerikut(m.id), ahsp_id: null, ...l })) }} />
              )
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-sm" aria-label={`Tambah baris AHSP di ${m.nama}`} onClick={() => setTambah({ menu: m.id, jenis: 'ahsp' })}>Tambah baris AHSP</button>
                <button type="button" className="btn btn-sm btn-ghost" aria-label={`Tambah baris lumpsum di ${m.nama}`} onClick={() => setTambah({ menu: m.id, jenis: 'lumpsum' })}>Tambah lumpsum</button>
              </div>
            ))}
          </article>
        )
      })}

      {data.menu.length === 0 && <p className="card text-sm" style={{ color: 'var(--text-secondary)' }}>RAB masih kosong. Tambahkan menu pertama, misalnya Rehabilitasi · Ruang Kelas.</p>}
      {bolehUbah && (menuBaru ? (
        <FormMenu onBatal={() => setMenuBaru(false)}
          onSimpan={(m) => { setMenuBaru(false); void jalankan(() => simpanMenu({ ...m, proyek_id: data.proyek.id, urutan: Math.max(0, ...data.menu.map((x) => x.urutan)) + 1 })) }} />
      ) : (
        <button type="button" className="btn" onClick={() => setMenuBaru(true)}>Tambah menu</button>
      ))}
    </div>
  )
}

/** Analisa lengkap satu pekerjaan (hanya baca): komponen × koefisien × harga; ubah analisanya di Pustaka. */
function PanelAnalisa({ a, judul, kode, ubahKe }: { a: ReturnType<typeof analisaTerpakai>[number]; judul: string; kode?: string; ubahKe?: string }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold mr-auto">{kode ? `[${kode}] - ` : ''}{a.uraian} ({a.satuan})</p>
        {ubahKe && <Link to={ubahKe} className="btn btn-sm btn-ghost">Ubah di Pustaka AHSP</Link>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm" aria-label={`Analisa ${judul}`}>
          <thead><tr><th className="p-1 text-left">Komponen</th><th className="p-1 text-left">Kode</th><th className="p-1">Sat</th><th className="p-1 text-right">Koef</th><th className="p-1 text-right">Harga</th><th className="p-1 text-right">Jumlah</th></tr></thead>
          <tbody>
            {a.kelompok.flatMap((k) => [
              <tr key={k.jenis}><td colSpan={6} className="p-1 font-semibold">{LABEL_JENIS_ANALISA[k.jenis]}</td></tr>,
              ...k.baris.map((x) => (
                <tr key={x.kode}><td className="p-1">{x.nama}</td><td className="p-1">{x.kode}</td><td className="p-1 text-center">{x.satuan}</td>
                  <td className="p-1 num">{formatDes(x.koefisien, 4)}</td><td className="p-1 num">{rp(x.harga)}</td><td className="p-1 num">{rp(x.jumlah)}</td></tr>
              )),
            ])}
            <tr><td colSpan={5} className="p-1 font-semibold">Harga satuan pekerjaan</td><td className="p-1 num font-semibold">{rp(a.hargaSatuan)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

function FormLumpsum({ onSimpan, onBatal }: { onSimpan: (l: { uraian: string; satuan: string; volume: string; harga_manual: number }) => void; onBatal: () => void }) {
  const [uraian, setUraian] = useState('')
  const [satuan, setSatuan] = useState('ls')
  const [volume, setVolume] = useState('1')
  const [harga, setHarga] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  function simpan() {
    const t = parseDesKetik(volume)
    const v = t === null ? null : bulatkan(t, 4)
    const h = parseRupiah(harga)
    if (!uraian.trim() || v === null || v < 0n || h === null) return setGalat('Lengkapi uraian, volume, dan harga satuan')
    onSimpan({ uraian: uraian.trim(), satuan: satuan.trim() || 'ls', volume: keTeksDb(v), harga_manual: h })
  }
  return (
    <div className="list-row grid gap-2 sm:grid-cols-5 items-end">
      <div className="sm:col-span-2"><label className="label" htmlFor="ls-uraian">Uraian</label><input id="ls-uraian" className="input" value={uraian} onChange={(e) => setUraian(e.target.value)} /></div>
      <div><label className="label" htmlFor="ls-volume">Volume</label><input id="ls-volume" className="input num" inputMode="decimal" value={volume} onChange={(e) => setVolume(e.target.value)} /></div>
      <div><label className="label" htmlFor="ls-satuan">Satuan</label><input id="ls-satuan" className="input" value={satuan} onChange={(e) => setSatuan(e.target.value)} /></div>
      <div><label className="label" htmlFor="ls-harga">Harga satuan</label><input id="ls-harga" className="input num" inputMode="numeric" value={harga} onChange={(e) => setHarga(e.target.value)} /></div>
      {galat && <p className="field-error sm:col-span-5" role="alert">{galat}</p>}
      <div className="sm:col-span-5 flex gap-2 justify-end">
        <button type="button" className="btn" onClick={onBatal}>Batal</button>
        <button type="button" className="btn btn-primary" onClick={simpan}>Simpan baris</button>
      </div>
    </div>
  )
}

function FormMenu({ onSimpan, onBatal }: { onSimpan: (m: Pick<RabMenu, 'kategori' | 'nama' | 'jumlah' | 'satuan'>) => void; onBatal: () => void }) {
  const [kategori, setKategori] = useState<KategoriMenu>('rehabilitasi')
  const [nama, setNama] = useState('')
  const [jumlah, setJumlah] = useState('1')
  const [satuan, setSatuan] = useState('Ruang')
  const ok = nama.trim() && /^[1-9]\d*$/.test(jumlah) && satuan.trim()
  return (
    <div className="card grid gap-2 sm:grid-cols-4 items-end">
      <div><label className="label" htmlFor="mn-kat">Kategori</label>
        <select id="mn-kat" className="input" value={kategori} onChange={(e) => setKategori(e.target.value as KategoriMenu)}>
          {KATEGORI_MENU.map((k) => <option key={k} value={k}>{LABEL_KATEGORI[k]}</option>)}
        </select></div>
      <div><label className="label" htmlFor="mn-nama">Nama menu</label><input id="mn-nama" className="input" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Ruang Kelas" /></div>
      <div><label className="label" htmlFor="mn-jumlah">Jumlah</label><input id="mn-jumlah" className="input num" inputMode="numeric" value={jumlah} onChange={(e) => setJumlah(e.target.value)} /></div>
      <div><label className="label" htmlFor="mn-satuan">Satuan</label><input id="mn-satuan" className="input" value={satuan} onChange={(e) => setSatuan(e.target.value)} /></div>
      <div className="sm:col-span-4 flex gap-2 justify-end">
        <button type="button" className="btn" onClick={onBatal}>Batal</button>
        <button type="button" className="btn btn-primary" disabled={!ok} onClick={() => onSimpan({ kategori, nama: nama.trim(), jumlah: Number(jumlah), satuan: satuan.trim() })}>Simpan menu</button>
      </div>
    </div>
  )
}
