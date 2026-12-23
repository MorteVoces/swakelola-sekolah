import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useSesi } from '../../auth/useSesi'
import { KATEGORI_MENU, type KategoriMenu, type RabItem, type RabMenu } from '../../lib/db-types'
import { formatRupiah, parseRupiah } from '../../lib/format'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { hitungRab } from './ahsp-core'
import { bulatkan, keTeksDb, parseDesKetik } from './desimal'
import { useAhsp, useDaerahTahun, usePustaka, type AhspLengkap } from './api-pustaka'
import { bukaKembaliRab, imporRab, sahkanRab, simpanItem, simpanMenu, simpanPengaturan, sinkronNilaiKontrak, useRab, type DataRab } from './api-rab'
import { BarisTambahItem } from './BarisTambahItem'
import { ImporWorkbook } from './ImporWorkbook'
import { kelompokItem } from './kelompok-core'
import { PanelImpor } from './PanelImpor'
import { parseRab } from './excel-core'
import { bacaSheetPintar } from './excel-io'
import { adaKepalaRab, parseRabPintar, ringkasImporPintar } from './impor-pintar'
import { keBarisRab } from './rab-data'
import { useBackup } from '../cco/api-backup'
import { useToast } from '../../layout/Toast'
import { usePanduan } from '../../layout/panduan'
import { LABEL_KATEGORI, rekapRab } from './rab-tabel-core'
import { TabelRab } from './TabelRab'
import { PitaKunci } from './PitaKunci'
import { TabRekap } from './TabRekap'

export { LABEL_KATEGORI }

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
  const [galat, setGalat] = useState<string | null>(null)
  const [ubahHarga, setUbahHarga] = useState(false)

  if (q.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat RAB" />
  if (!q.data) return <p className="list-row text-sm" role="alert">RAB tidak bisa dimuat.</p>
  const data = q.data
  const draf = data.proyek.status_rab === 'draf'
  const tl = !!pengguna?.team_leader
  const hak = bisa({ teamLeader: tl, jabatan }, 'kelola_rab') || tl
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
  const total = hitungRab(keBarisRab(data.item, data.komponen))

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold">RAB · {data.proyek.nama_sekolah}</h1>
            <span className={`badge ${draf ? 'warn' : 'ok'}`}>{draf ? 'Draf' : 'Disahkan'}</span>
          </div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {data.pengaturan && <>Harga {data.pengaturan.daerah} {data.pengaturan.tahun}</>}
            {namaAcuan && <> · Pustaka {namaAcuan}</>}
            {bolehUbah && data.pengaturan && !ubahHarga && (
              <button type="button" className="btn btn-sm btn-ghost ml-1" aria-label="Ubah daerah harga" onClick={() => setUbahHarga(true)}>Ubah</button>
            )}
          </p>
        </div>
        {data.pengaturan && (
          <div className="text-right">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Total RAB</p>
            <p className="num text-xl font-semibold" data-testid="total-rab">{formatRupiah(Number(total.total))}</p>
          </div>
        )}
      </div>
      {galat && <p className="field-error" role="alert">{galat}</p>}
      {!draf && (
        <PitaKunci jenis="rab" teamLeader={tl} keCco={`/proyek/${proyekId}/cco`}
          onBukaKunci={() => {
            if (window.confirm('Buka kunci RAB? Status kembali ke Draf dan harga mengikuti pustaka terbaru.')) void jalankan(() => bukaKembaliRab(proyekId))
          }} />
      )}
      {bolehUbah && data.pengaturan && ubahHarga && (
        <Pengaturan proyekId={proyekId} boleh awal={data.pengaturan} onBatal={() => setUbahHarga(false)}
          onSimpan={(d, t, pk) => { setUbahHarga(false); void jalankan(() => simpanPengaturan(proyekId, d, t, pk)) }} />
      )}
      {!data.pengaturan ? (
        <Pengaturan proyekId={proyekId} boleh={bolehUbah} onSimpan={(d, t, pk) => jalankan(() => simpanPengaturan(proyekId, d, t, pk))} />
      ) : data.menu.length === 0 ? (
        <MulaiRab bolehUbah={bolehUbah} ahsp={ahsp} siapAhsp={!qAhsp.isLoading && !!qAhsp.data}
          onMenu={(m) => jalankan(() => simpanMenu({ ...m, proyek_id: proyekId, urutan: 1 }))}
          onImpor={async (d) => { await imporRab(proyekId, d); await segarkan() }}
          imporTim={(
            <ImporWorkbook proyekId={proyekId} kantorId={pengguna?.kantor_id ?? ''} daerah={data.pengaturan.daerah} tahun={data.pengaturan.tahun}
              pustaka={daftarPustaka} onSelesai={segarkan} />
          )} />
      ) : (
        <IsiRab data={data} ahsp={ahsp} sumber={(a) => (custom.has(a.pustaka_id) ? 'custom' : 'resmi')} bolehUbah={bolehUbah}
          dariBackup={new Set((qBackup.data ?? []).filter((x) => x.jenis === 'rencana').map((x) => x.rab_item_id))} bolehSahkan={hak && draf} jalankan={jalankan}
          ambilTerbaru={async () => {
            const r = await q.refetch()
            if (r.error || !r.data) throw new Error('Tidak bisa memuat RAB terbaru. Periksa sinyal lalu coba lagi.')
            return r.data
          }} />
      )}
    </section>
  )
}

/** RAB kosong: isi menu pertama langsung, atau impor dari Excel. */
function MulaiRab(p: {
  bolehUbah: boolean; ahsp: AhspLengkap[]; siapAhsp: boolean
  onMenu: (m: Pick<RabMenu, 'kategori' | 'nama' | 'jumlah' | 'satuan'>) => Promise<unknown>
  onImpor: (d: Parameters<typeof imporRab>[1]) => Promise<void>
  /** Impor lengkap file Excel tim (harga, AHSP, RAB). */
  imporTim: ReactNode
}) {
  if (!p.bolehUbah) return <p className="card text-sm" style={{ color: 'var(--text-secondary)' }}>RAB belum diisi perencana.</p>
  return (
    <div className="space-y-3">
      <div className="card space-y-2">
        <h2 className="font-semibold">Impor RAB lengkap dari Excel tim</h2>
        <p className="form-ket">Digunakan untuk: membaca file RAB tim sekaligus (sheet Bahan, Analisa Harga, dan sheet RAB per ruang): harga material dan upah per kategori, AHSP, lalu RAB-nya.</p>
        {p.imporTim}
      </div>
      <div className="card space-y-3">
        <div className="space-y-1">
          <h2 className="font-semibold">Mulai RAB</h2>
          <p className="form-ket">Digunakan untuk: membuat menu pertama, misalnya Rehabilitasi · Ruang Kelas 1. Item pekerjaan ditambahkan di dalam menu.</p>
        </div>
        <FormMenu tanpaBatal onSimpan={p.onMenu} onBatal={() => undefined} />
      </div>
      <div className="card space-y-2">
        <p className="text-sm">Atau impor dari template Excel, atau impor pintar dari file RAB perencana (judul A/B, sub-judul I/II, kolom Uraian–Volume–Satuan–Harga).</p>
        {!p.siapAhsp ? (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Memuat pustaka AHSP…</p>
        ) : (
          <>
            <PanelImpor label="RAB" sheet="RAB" parse={(rows) => parseRab(rows, new Set(p.ahsp.map((a) => a.kode)))}
              ringkasan={(d) => `${d.menu.length} menu, ${d.item.length} baris`} simpan={p.onImpor} />
            <PanelImpor label="RAB perencana (impor pintar)" labelTombol="Impor pintar" tanpaTemplate sheet="RAB"
              baca={(f) => bacaSheetPintar(f, adaKepalaRab)}
              parse={(rows) => { const r = parseRabPintar(rows, p.ahsp); return { data: r.data, galat: r.galat } }}
              ringkasan={(d) => ringkasImporPintar(d, LABEL_KATEGORI)} simpan={p.onImpor} />
          </>
        )}
      </div>
    </div>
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
      <p className="form-ket">
        Daerah & tahun harga menentukan harga dasar upah, bahan, dan alat (HSPK/harga satuan dasar) yang dipakai. Pustaka AHSP menentukan
        analisa (koefisien) tiap pekerjaan. Harga satuan pekerjaan = koefisien AHSP × harga dasar daerah itu.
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
            <label className="label" htmlFor="rab-daerah">Daerah harga dasar (HSPK)</label>
            <input id="rab-daerah" className="input" list="rab-daerah-list" value={daerah} onChange={(e) => { setDisentuh(true); setDaerah(e.target.value) }} />
            <datalist id="rab-daerah-list">{[...new Set(dt.map((d) => d.daerah))].map((d) => <option key={d} value={d} />)}</datalist>
          </div>
          {acuan.length > 0 && (
            <div>
              <label className="label" htmlFor="rab-pustaka">Pustaka AHSP (analisa)</label>
              <select id="rab-pustaka" className="input" value={pustakaTerpilih} onChange={(e) => setPustakaId(e.target.value)}>
                {acuan.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="rab-tahun">Tahun harga</label>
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

function IsiRab({ data, ahsp, sumber, bolehUbah, dariBackup, bolehSahkan, jalankan, ambilTerbaru }: {
  data: DataRab
  dariBackup: Set<string>
  ahsp: AhspLengkap[]
  sumber: (a: AhspLengkap) => 'resmi' | 'custom'
  bolehUbah: boolean
  bolehSahkan: boolean
  jalankan: (f: () => Promise<void>) => Promise<boolean>
  /** Data RAB langsung dari server, untuk konfirmasi pengesahan dengan total terbaru. */
  ambilTerbaru: () => Promise<DataRab>
}) {
  const qc = useQueryClient()
  const toast = useToast()
  const panduan = usePanduan()
  const [sp, setSp] = useSearchParams()
  const bagian: 'rab' | 'rekap' = sp.get('tab') === 'rekap' ? 'rekap' : 'rab'
  const keBagian = (b: 'rab' | 'rekap') => setSp((x) => { const y = new URLSearchParams(x); if (b === 'rekap') y.set('tab', 'rekap'); else y.delete('tab'); return y }, { replace: true })
  const [menuBaru, setMenuBaru] = useState(false)
  const hasil = useMemo(() => hitungRab(keBarisRab(data.item, data.komponen)), [data])
  // Nilai kontrak proyek mengikuti total RAB (PPN, dibulatkan) selama RAB terbuka; dikirim sekali per perubahan.
  const nilaiKontrak = hasil.lengkap
    ? Number(rekapRab(data.menu, hasil, { aktif: data.pengaturan?.ppn_aktif ?? true, persen: Number(data.pengaturan?.ppn_persen ?? 11) }).dibulatkan)
    : null
  const terkirim = useRef<number | null>(null)
  useEffect(() => {
    if (!bolehUbah || data.proyek.status_rab !== 'draf' || nilaiKontrak === null || nilaiKontrak === Number(data.proyek.nilai_bantuan ?? -1)) return
    if (terkirim.current === nilaiKontrak) return
    const t = setTimeout(() => {
      terkirim.current = nilaiKontrak
      void sinkronNilaiKontrak(data.proyek.id, nilaiKontrak)
        .then(() => qc.invalidateQueries({ queryKey: ['proyek'] }))
        .catch(() => { terkirim.current = null })
    }, 800)
    return () => clearTimeout(t)
  }, [bolehUbah, data.proyek.status_rab, data.proyek.id, data.proyek.nilai_bantuan, nilaiKontrak, qc])
  const kirimItem = (i: RabItem, ubah: Partial<RabItem>) => simpanItem({ ...i, volume: String(i.volume), ...ubah } as Parameters<typeof simpanItem>[0])

  /** Simpan sebaris lalu tawarkan Urungkan (menulis kembali baris aslinya). */
  async function simpanSebaris(i: RabItem, label: string, ubah: Partial<RabItem>): Promise<boolean> {
    const ok = await jalankan(() => kirimItem(i, ubah))
    if (ok) toast.tampilkan({ teks: `${label} ${i.uraian} tersimpan`, aksi: { label: 'Urungkan', jalankan: () => void jalankan(() => kirimItem(i, {})) } })
    return ok
  }
  const urutanBerikut = (menuId: string) => Math.max(0, ...data.item.filter((i) => i.menu_id === menuId).map((i) => i.urutan)) + 1

  const tablist = (
    <div role="tablist" aria-label="Bagian RAB" className="flex flex-wrap gap-2">
      {([['rab', 'RAB'], ['rekap', 'Rekap + PPN']] as const).map(([k, t]) => (
        <button key={k} type="button" role="tab" aria-selected={bagian === k} className={`seg-btn${bagian === k ? ' is-active' : ''}`} onClick={() => keBagian(k)}>{t}</button>
      ))}
    </div>
  )
  if (bagian === 'rekap') {
    return (
      <div className="space-y-3">
        {tablist}
        <TabRekap data={data} hasil={hasil} bolehUbah={bolehUbah} jalankan={jalankan} />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {tablist}
      {!hasil.lengkap && <p className="text-sm"><span className="badge warn">Belum lengkap</span> Ada harga dasar yang belum tersedia di pustaka.</p>}
      <p className="form-ket">Digunakan untuk: menyusun daftar pekerjaan, volume, dan harga. Klik angka bergaris putus-putus untuk mengubah langsung. Enter = simpan, Esc = batal.</p>
      <TabelRab data={data} hasil={hasil} bolehUbah={bolehUbah} dariBackup={dariBackup} ahsp={ahsp} sumber={sumber} jalankan={jalankan}
        simpanSebaris={simpanSebaris}
        onUbahVolume={async (i, teks) => {
          const t = parseDesKetik(teks)
          if (t === null || t < 0n) return false
          return simpanSebaris(i, 'Volume', { volume: keTeksDb(bulatkan(t, 4)) } as Partial<RabItem>)
        }}
        onUbahHarga={async (i, teks) => {
          const n = parseRupiah(teks)
          if (n === null || n < 0) return false
          return simpanSebaris(i, 'Harga', { harga_manual: n })
        }}
        barisTambah={data.pengaturan ? (menuId, namaMenu, kolom) => (
          <BarisTambahItem key={menuId} proyekId={data.proyek.id} menuId={menuId} namaMenu={namaMenu} kolom={kolom}
            urutan={urutanBerikut(menuId)} daerah={data.pengaturan!.daerah} tahun={data.pengaturan!.tahun}
            pustakaAcuan={data.pengaturan!.pustaka_id ?? null} ahsp={ahsp} sumber={sumber}
            kelompokAda={[...new Set(data.item.map((x) => kelompokItem(x)))]}
            onSelesai={() => jalankan(async () => undefined)} />
        ) : undefined} />
      <div className="flex flex-wrap items-center gap-2">
        {bolehUbah && !menuBaru && <button type="button" className="btn" onClick={() => setMenuBaru(true)}><Plus aria-hidden="true" strokeWidth={1.75} size={15} /> Tambah menu</button>}
        <span className="grow" />
        {bolehSahkan && !hasil.lengkap && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum bisa disahkan: masih ada harga dasar yang belum ada.</p>}
        {bolehSahkan && (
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
              const nilai = Number(rekapRab(baru.menu, h, { aktif: !!baru.pengaturan?.ppn_aktif, persen: Number(baru.pengaturan?.ppn_persen ?? 11) }).dibulatkan)
              const isiNilai = Number(data.proyek.nilai_bantuan ?? -1) === 0 ? ` Nilai bantuan proyek belum diisi; akan diisi ${formatRupiah(nilai)} dari RAB ini.` : ''
              const pesan = `Sahkan RAB senilai ${formatRupiah(Number(h.total))}? Setelah disahkan, RAB dikunci: koefisien dan harga dibekukan, perubahan hanya lewat CCO oleh pengawas atau dibuka kunci oleh Team Leader.${isiNilai}`
              if (window.confirm(pesan)) void jalankan(async () => { await sahkanRab(data.proyek.id, nilai); void qc.invalidateQueries({ queryKey: ['proyek'] }) }).then((ok) => { if (ok) panduan('rab-disahkan', data.proyek.id) })
            })()}>Sahkan RAB</button>
        )}
      </div>
      {bolehUbah && menuBaru && (
        <FormMenu onBatal={() => setMenuBaru(false)}
          onSimpan={(m) => { setMenuBaru(false); void jalankan(() => simpanMenu({ ...m, proyek_id: data.proyek.id, urutan: Math.max(0, ...data.menu.map((x) => x.urutan)) + 1 })) }} />
      )}
    </div>
  )
}

function FormMenu({ onSimpan, onBatal, tanpaBatal }: { onSimpan: (m: Pick<RabMenu, 'kategori' | 'nama' | 'jumlah' | 'satuan'>) => unknown; onBatal: () => void; tanpaBatal?: boolean }) {
  const [proses, setProses] = useState(false)
  const [kategori, setKategori] = useState<KategoriMenu>('rehabilitasi')
  const [nama, setNama] = useState('')
  const [jumlah, setJumlah] = useState('1')
  const [satuan, setSatuan] = useState('Ruang')
  const ok = nama.trim() && /^[1-9]\d*$/.test(jumlah) && satuan.trim()
  return (
    <div className={`${tanpaBatal ? '' : 'card '}grid gap-2 sm:grid-cols-4 items-end`}>
      <div><label className="label" htmlFor="mn-kat">Kategori</label>
        <select id="mn-kat" className="input" value={kategori} onChange={(e) => setKategori(e.target.value as KategoriMenu)}>
          {KATEGORI_MENU.map((k) => <option key={k} value={k}>{LABEL_KATEGORI[k]}</option>)}
        </select></div>
      <div><label className="label" htmlFor="mn-nama">Nama menu</label><input id="mn-nama" className="input" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Ruang Kelas" /></div>
      <div><label className="label" htmlFor="mn-jumlah">Jumlah</label><input id="mn-jumlah" className="input num" inputMode="numeric" value={jumlah} onChange={(e) => setJumlah(e.target.value)} /></div>
      <div><label className="label" htmlFor="mn-satuan">Satuan</label><input id="mn-satuan" className="input" value={satuan} onChange={(e) => setSatuan(e.target.value)} /></div>
      <div className="sm:col-span-4 flex gap-2 justify-end">
        {!tanpaBatal && <button type="button" className="btn" onClick={onBatal}>Batal</button>}
        <button type="button" className="btn btn-primary" disabled={!ok || proses}
          onClick={() => {
            if (proses) return
            setProses(true)
            void Promise.resolve(onSimpan({ kategori, nama: nama.trim(), jumlah: Number(jumlah), satuan: satuan.trim() })).finally(() => setProses(false))
          }}>{proses ? 'Menyimpan…' : 'Simpan menu'}</button>
      </div>
    </div>
  )
}
