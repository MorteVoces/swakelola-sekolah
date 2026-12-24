import { aksiAda } from '../../layout/MenuAksi'
import { tanya } from '../../layout/Tanya'
import { PilihBaris } from '../../layout/PilihBaris'
import { ringkasHasil, satuPerSatu } from '../../layout/pilih-baris-core'
import { GalatMuat } from '../../layout/GalatMuat'
import { KODE_REKENING } from './kode-rekening'
import { InputRupiah } from '../../layout/InputRupiah'
import { nomorBukuBaru, uraianRekening } from './kuitansi-core'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { usePanduan } from '../../layout/panduan'
import { pindahMenghilangkanIsian, usePenjagaKeluar } from '../../lib/penjaga-keluar'
import { useSesi } from '../../auth/useSesi'
import { formatRupiah, formatTanggal, parseRupiah } from '../../lib/format'
import { useProyek } from '../proyek/api'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { JENIS_TENAGA, LABEL_TENAGA, type JenisTenaga } from '../pengawasan/progres-core'
import { hariIniIso } from '../pengawasan/ringkas'
import {
  hapusAktual, hapusPekerja, hapusTransaksi, hapusTransport, setHariKerja, simpanTransaksi, tambahAktual,
  tambahPekerja, tambahPelaksana, tambahTransport, useKeuangan, type DataKeuangan,
} from './api-keuangan'
import {
  bukuKas, bukuPajak, jenisBukti, kekuranganSaldo, LABEL_KATEGORI_TRX, LABEL_PAJAK, SARINGAN_KOSONG, saringTrx, sisaPlafon,
  type JenisPajak, type JenisTrx, type Kas, type KategoriTrx,
} from './keuangan-core'

type Tab = 'transaksi' | 'upah' | 'transport' | 'aktual'
const rp = (n: number) => formatRupiah(n)
const BUKTI = { nota: 'Nota', kwitansi: 'Kwitansi', spk: 'SPK' }

export function HalamanKeuangan() {
  const { id } = useParams()
  const proyekId = id!
  const qc = useQueryClient()
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const qP = useProyek(proyekId)
  const qK = useKeuangan(proyekId)
  const [tab, setTab] = useState<Tab>('transaksi')
  const [galat, setGalat] = useState<string | null>(null)
  const tl = !!pengguna?.team_leader
  const boleh = bisa({ teamLeader: tl, jabatan }, 'kelola_keuangan') || tl

  if (qP.isLoading || qK.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat keuangan" />
  if (!qP.data || !qK.data) return <GalatMuat teks="Keuangan tidak bisa dimuat." />
  const proyek = qP.data.proyek
  const d = qK.data
  const hariIni = hariIniIso()
  const bank = bukuKas(d.transaksi, 'bank', '2000-01-01', hariIni, d.pajak).saldoAkhir
  const tunai = bukuKas(d.transaksi, 'tunai', '2000-01-01', hariIni, d.pajak).saldoAkhir
  const pajak = bukuPajak(d.transaksi, d.pajak, '2000-01-01', '2100-12-31').belumDisetor
  const masuk = d.transaksi.filter((t) => t.jenis === 'masuk').reduce((s, t) => s + t.nominal, 0)
  /** true bila berhasil; form hanya dikosongkan saat berhasil supaya isian tidak hilang. */
  const jalankan = async (f: () => Promise<unknown>) => {
    setGalat(null)
    try {
      await f()
      await qc.invalidateQueries({ queryKey: ['keuangan', proyekId] })
      return true
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal menyimpan')
      return false
    }
  }
  const pilihTab = async (k: Tab) => {
    if (k !== tab && (!pindahMenghilangkanIsian() || await tanya('Pindah tab? Isian yang belum disimpan akan hilang.', { ya: 'Pindah', bahaya: true }))) setTab(k)
  }
  const tabs: [Tab, string][] = [['transaksi', 'Transaksi'], ['upah', 'Upah & HOK'], ['transport', 'Transport'],
    ...(boleh ? [['aktual', 'Aktual & plafon'] as [Tab, string]] : [])]

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Keuangan</h1>
        <Link to={`/proyek/${proyekId}/logistik`} className="btn btn-sm btn-ghost">Logistik (material)</Link>
        <Link to={`/proyek/${proyekId}/keuangan/cetak`} className="btn btn-sm btn-ghost">Cetak buku &amp; laporan</Link>
      </div>
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Kartu label="Dana diterima" nilai={rp(masuk)} catatan={`dari ${rp(proyek.nilai_bantuan)}`} />
        <Kartu label="Saldo bank" nilai={rp(bank)} />
        <Kartu label="Saldo kas tunai" nilai={rp(tunai)} />
        <Kartu label="Pajak belum disetor" nilai={rp(pajak)} />
      </div>
      <div role="tablist" className="flex flex-wrap gap-2">
        {tabs.map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} className={`seg-btn${tab === k ? ' is-active' : ''}`} onClick={() => void pilihTab(k)}>{l}</button>)}
      </div>
      {galat && <p className="field-error" role="alert">{galat}</p>}
      {tab === 'transaksi' && <TabTransaksi proyekId={proyekId} d={d} boleh={boleh} jalankan={jalankan} />}
      {tab === 'upah' && <TabUpah proyekId={proyekId} d={d} boleh={boleh} jalankan={jalankan} />}
      {tab === 'transport' && <TabTransport proyekId={proyekId} d={d} boleh={boleh} jalankan={jalankan} />}
      {tab === 'aktual' && boleh && <TabAktual proyekId={proyekId} d={d} jalankan={jalankan} />}
    </section>
  )
}

function Kartu({ label, nilai, catatan }: { label: string; nilai: string; catatan?: string }) {
  return (
    <div className="card space-y-1">
      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{label}</p>
      <p className="font-semibold num">{nilai}</p>
      {catatan && <p className="text-xs num" style={{ color: 'var(--text-secondary)' }}>{catatan}</p>}
    </div>
  )
}

function Bidang({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <div><label className="label" htmlFor={id}>{label}</label>{children}</div>
}

type Jalankan = (f: () => Promise<unknown>) => Promise<boolean>

/** Aksi hapus untuk baris yang dicentang, dipakai semua daftar di halaman ini. */
const hapusBanyak = (sebutan: string, hapus: (id: string) => Promise<unknown>, jalankan: Jalankan) => (ids: string[]) => [{
  label: 'Hapus', bahaya: true, jalankan: async () => {
    if (!await tanya(`Hapus ${ids.length} ${sebutan}? Tidak bisa dikembalikan.`)) return
    let hasil = ''
    void jalankan(async () => {
      const h = await satuPerSatu(ids, hapus)
      if (h.gagal.length) hasil = ringkasHasil(h, sebutan)
      // Kegagalan sebagian: daftar tetap dimuat ulang supaya yang sudah terhapus hilang dari layar
      return h
    }).then(() => { if (hasil) void jalankan(() => Promise.reject(new Error(hasil))) })
  },
}]
const hapusSatu = (label: string, jalankan: () => void) => ({ label: 'Hapus', bahaya: true, jalankan: async () => { if (await tanya(`${label}?`)) jalankan() } })

function TombolHapus({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="btn btn-icon btn-ghost btn-danger" aria-label={label} onClick={async () => { if (await tanya(`${label}?`)) onClick() }}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
    </button>
  )
}

// ---------- Transaksi ----------
const PER_TAMPIL = 50
const NAMA_KAS: Record<Kas, string> = { tunai: 'kas tunai', bank: 'bank' }

function TabTransaksi({ proyekId, d, boleh, jalankan }: { proyekId: string; d: DataKeuangan; boleh: boolean; jalankan: Jalankan }) {
  // id dibuat di HP: kirim ulang setelah galat/ketuk dua kali memperbarui transaksi yang sama, tidak menggandakannya
  const kosong = () => ({ id: crypto.randomUUID() as string, tanggal: hariIniIso(), jenis: 'keluar' as JenisTrx, kas: 'tunai' as Kas, ke_kas: 'tunai' as Kas, kategori: 'bahan' as KategoriTrx, uraian: '', penerima: '', nominal: '', nomor_bukti: '', kode_rekening: '', kode_kegiatan: '', penerima_wakil: '', penerima_jabatan: '' })
  const [f, setF] = useState(kosong)
  const navigate = useNavigate()
  const panduan = usePanduan()
  const [proses, setProses] = useState(false)
  const [pajak, setPajak] = useState<{ jenis: JenisPajak; nominal: string; disetor_pada?: string | null }[]>([])
  const [galat, setGalat] = useState<string | null>(null)
  /** Isi form saat dibuka lewat Ubah; pembanding untuk "ada isian yang belum disimpan". */
  const [asli, setAsli] = useState('')
  const [saring, setSaring] = useState(SARINGAN_KOSONG)
  const [batas, setBatas] = useState(PER_TAMPIL)
  const semuaUrut = [...d.transaksi].sort((a, b) => b.tanggal.localeCompare(a.tanggal))
  const cocok = saringTrx(semuaUrut, saring)
  const urut = cocok.slice(0, batas)
  const bulanAda = [...new Set(semuaUrut.map((t) => t.tanggal.slice(0, 7)))]
  const kategoriAda = [...new Set(semuaUrut.map((t) => t.kategori))]
  const disaring = JSON.stringify(saring) !== JSON.stringify(SARINGAN_KOSONG)
  const ubahSaring = (x: Partial<typeof saring>) => { setSaring({ ...saring, ...x }); setBatas(PER_TAMPIL) }
  const jumlahJenis = (j: JenisTrx) => cocok.filter((t) => t.jenis === j).reduce((s, t) => s + t.nominal, 0)
  const trxPer = new Map(semuaUrut.map((t) => [t.id, t]))
  const sedangUbah = d.transaksi.some((t) => t.id === f.id)
  const kotor = asli ? JSON.stringify([f, pajak]) !== asli : !!(f.uraian.trim() || f.penerima.trim() || f.nominal.trim() || pajak.length)
  usePenjagaKeluar(kotor)
  const kosongkan = (tanggal = hariIniIso()) => { setF({ ...kosong(), tanggal }); setPajak([]); setAsli(''); setGalat(null) }

  async function simpan() {
    setGalat(null)
    const n = parseRupiah(f.nominal)
    if (!f.uraian.trim() || !n || n <= 0) return setGalat('Isi uraian dan nominal')
    const pj = pajak.map((p) => ({ jenis: p.jenis, nominal: parseRupiah(p.nominal) ?? 0, disetor_pada: p.disetor_pada ?? null }))
    if (pj.some((p) => p.nominal <= 0)) return setGalat('Nominal pajak harus diisi')
    if (f.jenis === 'pindah' && f.ke_kas === f.kas) return setGalat('Kas tujuan harus berbeda dengan kas asal')
    const kurang = kekuranganSaldo(d.transaksi, d.pajak, { id: f.id, tanggal: f.tanggal, jenis: f.jenis, kas: f.kas, ke_kas: f.jenis === 'pindah' ? f.ke_kas : null, nominal: n }, f.jenis === 'keluar' ? pj : [])
    if (kurang > 0 && !await tanya(`Saldo ${NAMA_KAS[f.kas]} kurang ${rp(kurang)}. Tetap catat? Periksa dulu apakah kasnya sudah benar atau ada dana masuk dan pindah buku yang belum dicatat.`, { ya: 'Tetap catat' })) return
    setProses(true)
    const ok = await jalankan(() => simpanTransaksi({
      id: f.id, proyek_id: proyekId, tanggal: f.tanggal, uraian: f.uraian.trim(), jenis: f.jenis, kas: f.kas,
      ke_kas: f.jenis === 'pindah' ? f.ke_kas : null,
      kategori: f.jenis === 'masuk' ? 'dana_masuk' : f.jenis === 'pindah' ? 'pindah_buku' : f.kategori,
      nominal: n, penerima: f.penerima.trim(), pajak: f.jenis === 'keluar' ? pj : [],
      // Pengeluaran baru tanpa nomor bukti: nomor BNU disimpan, supaya kuitansi cetak ulang selalu sama
      nomor_bukti: f.nomor_bukti.trim() || (f.jenis === 'keluar' && !sedangUbah ? nomorBukuBaru(d.transaksi, f.tanggal) : ''),
      ...(f.jenis === 'keluar'
        ? { kode_rekening: f.kode_rekening.trim(), kode_kegiatan: f.kode_kegiatan.trim(), penerima_wakil: f.penerima_wakil.trim(), penerima_jabatan: f.penerima_jabatan.trim() }
        : { kode_rekening: '', kode_kegiatan: '', penerima_wakil: '', penerima_jabatan: '' }),
    }))
    setProses(false)
    if (!ok) return
    if (f.jenis === 'keluar' && !sedangUbah) panduan('transaksi-tersimpan', proyekId, f.id)
    kosongkan(f.tanggal)
  }

  async function ubah(t: DataKeuangan['transaksi'][number]) {
    if (kotor && !await tanya('Buka transaksi ini? Isian yang belum disimpan akan hilang.', { ya: 'Buka', bahaya: true })) return
    const isi: ReturnType<typeof kosong> = { id: t.id, tanggal: t.tanggal, jenis: t.jenis, kas: t.kas, ke_kas: t.ke_kas ?? (t.kas === 'tunai' ? 'bank' : 'tunai'), kategori: t.kategori,
      uraian: t.uraian, penerima: t.penerima, nominal: t.nominal.toLocaleString('id-ID'), nomor_bukti: t.nomor_bukti,
      kode_rekening: t.kode_rekening ?? '', kode_kegiatan: t.kode_kegiatan ?? '', penerima_wakil: t.penerima_wakil ?? '', penerima_jabatan: t.penerima_jabatan ?? '' }
    const pj = d.pajak.filter((p) => p.transaksi_id === t.id).map((p) => ({ jenis: p.jenis, nominal: p.nominal.toLocaleString('id-ID'), disetor_pada: p.disetor_pada }))
    setF(isi); setPajak(pj); setAsli(JSON.stringify([isi, pj])); setGalat(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function setor(pId: string, transaksiId: string) {
    const t = d.transaksi.find((x) => x.id === transaksiId)!
    const semua = d.pajak.filter((p) => p.transaksi_id === transaksiId)
    await jalankan(() => simpanTransaksi({ ...t, proyek_id: proyekId,
      pajak: semua.map((p) => ({ jenis: p.jenis, nominal: p.nominal, disetor_pada: p.id === pId ? hariIniIso() : p.disetor_pada })) }))
  }

  return (
    <div className="space-y-3">
      {boleh && (
        <div className="card space-y-3">
          <h2 className="font-semibold">{sedangUbah ? 'Ubah transaksi' : 'Catat transaksi'}</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <Bidang id="tr-tanggal" label="Tanggal"><input id="tr-tanggal" type="date" className="input" value={f.tanggal} onChange={(e) => setF({ ...f, tanggal: e.target.value })} /></Bidang>
            <Bidang id="tr-jenis" label="Jenis">
              <select id="tr-jenis" className="input" value={f.jenis} onChange={(e) => setF({ ...f, jenis: e.target.value as JenisTrx })}>
                <option value="keluar">Pengeluaran</option><option value="masuk">Dana masuk</option><option value="pindah">Pindah buku</option>
              </select>
            </Bidang>
            <Bidang id="tr-kas" label={f.jenis === 'pindah' ? 'Dari kas' : 'Kas'}>
              <select id="tr-kas" className="input" value={f.kas} onChange={(e) => setF({ ...f, kas: e.target.value as Kas })}>
                <option value="tunai">Tunai</option><option value="bank">Bank</option>
              </select>
            </Bidang>
            {f.jenis === 'pindah' ? (
              <Bidang id="tr-ke" label="Ke kas">
                <select id="tr-ke" className="input" value={f.ke_kas} onChange={(e) => setF({ ...f, ke_kas: e.target.value as Kas })}>
                  <option value="tunai">Tunai</option><option value="bank">Bank</option>
                </select>
              </Bidang>
            ) : f.jenis === 'keluar' ? (
              <Bidang id="tr-kategori" label="Kategori">
                <select id="tr-kategori" className="input" value={f.kategori} onChange={(e) => setF({ ...f, kategori: e.target.value as KategoriTrx })}>
                  {(['bahan', 'upah', 'alat', 'transport', 'operasional', 'lainnya'] as KategoriTrx[]).map((k) => <option key={k} value={k}>{LABEL_KATEGORI_TRX[k]}</option>)}
                </select>
              </Bidang>
            ) : <div />}
            <div className="sm:col-span-2"><Bidang id="tr-uraian" label="Uraian"><input id="tr-uraian" className="input" value={f.uraian} onChange={(e) => setF({ ...f, uraian: e.target.value })} /></Bidang></div>
            <Bidang id="tr-penerima" label={f.jenis === 'masuk' ? 'Dari' : 'Penerima/toko'}><input id="tr-penerima" className="input" value={f.penerima} onChange={(e) => setF({ ...f, penerima: e.target.value })} /></Bidang>
            <Bidang id="tr-nominal" label="Nominal (Rp)"><InputRupiah id="tr-nominal" value={f.nominal} onChange={(e) => setF({ ...f, nominal: e.target.value })} /></Bidang>
            <Bidang id="tr-bukti" label="Nomor bukti"><input id="tr-bukti" className="input" value={f.nomor_bukti} onChange={(e) => setF({ ...f, nomor_bukti: e.target.value })} /></Bidang>
          </div>
          {f.jenis === 'keluar' && (
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <Bidang id="tr-rekening" label="Kode rekening (kuitansi)">
                  <input id="tr-rekening" className="input" list="daftar-kode-rekening" value={f.kode_rekening}
                    onChange={(e) => setF({ ...f, kode_rekening: e.target.value.split(' ')[0] })} />
                </Bidang>
                <datalist id="daftar-kode-rekening">
                  {KODE_REKENING.map(([k, u]) => <option key={k} value={k}>{u}</option>)}
                </datalist>
                {f.kode_rekening && <p className="text-xs mt-1" style={{ color: uraianRekening(f.kode_rekening) ? 'var(--text-secondary)' : 'var(--danger)' }}>{uraianRekening(f.kode_rekening) || 'Kode tidak ada di daftar'}</p>}
              </div>
              <Bidang id="tr-kegiatan" label="Kode kegiatan"><input id="tr-kegiatan" className="input" value={f.kode_kegiatan} onChange={(e) => setF({ ...f, kode_kegiatan: e.target.value })} /></Bidang>
              <div />
              <Bidang id="tr-wakil" label="Nama pemilik/direktur toko"><input id="tr-wakil" className="input" value={f.penerima_wakil} onChange={(e) => setF({ ...f, penerima_wakil: e.target.value })} /></Bidang>
              <Bidang id="tr-jabatan" label="Jabatan di toko"><input id="tr-jabatan" className="input" placeholder="Direktur" value={f.penerima_jabatan} onChange={(e) => setF({ ...f, penerima_jabatan: e.target.value })} /></Bidang>
            </div>
          )}
          {f.jenis === 'keluar' && (
            <div className="space-y-2">
              {pajak.map((p, i) => (
                <div key={i} className="grid gap-2 grid-cols-[10rem_1fr_auto] items-end">
                  <Bidang id={`tr-pj-${i}`} label="Pajak">
                    <select id={`tr-pj-${i}`} className="input" value={p.jenis} onChange={(e) => setPajak(pajak.map((x, j) => (j === i ? { ...x, jenis: e.target.value as JenisPajak } : x)))}>
                      {(Object.keys(LABEL_PAJAK) as JenisPajak[]).map((k) => <option key={k} value={k}>{LABEL_PAJAK[k]}</option>)}
                    </select>
                  </Bidang>
                  <Bidang id={`tr-pjn-${i}`} label="Nominal pajak"><InputRupiah id={`tr-pjn-${i}`} value={p.nominal} onChange={(e) => setPajak(pajak.map((x, j) => (j === i ? { ...x, nominal: e.target.value } : x)))} /></Bidang>
                  <button type="button" className="btn btn-icon btn-ghost" aria-label="Hapus pajak" onClick={() => setPajak(pajak.filter((_, j) => j !== i))}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-sm" onClick={() => setPajak([...pajak, { jenis: 'pph22', nominal: '' }])}>Tambah pajak dipungut</button>
            </div>
          )}
          {galat && <p className="field-error" role="alert">{galat}</p>}
          <div className="flex justify-end gap-2">
            {sedangUbah && <button type="button" className="btn" onClick={() => kosongkan()}>Batal</button>}
            <button type="button" className="btn btn-primary" disabled={proses} onClick={() => void simpan()}>{proses ? 'Menyimpan…' : 'Simpan transaksi'}</button>
          </div>
        </div>
      )}
      {semuaUrut.length > 0 && (
        <div className="card space-y-2" role="search" aria-label="Cari transaksi">
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1"><Bidang id="sr-cari" label="Cari"><input id="sr-cari" type="search" className="input" placeholder="Uraian, toko, nomor, nominal" value={saring.cari} onChange={(e) => ubahSaring({ cari: e.target.value })} /></Bidang></div>
            <Bidang id="sr-bulan" label="Bulan">
              <select id="sr-bulan" className="input" value={saring.bulan} onChange={(e) => ubahSaring({ bulan: e.target.value })}>
                <option value="">Semua bulan</option>
                {bulanAda.map((b) => <option key={b} value={b}>{formatTanggal(`${b}-01`).replace(/^\S+ /, '')}</option>)}
              </select>
            </Bidang>
            <Bidang id="sr-kategori" label="Kategori transaksi">
              <select id="sr-kategori" className="input" value={saring.kategori} onChange={(e) => ubahSaring({ kategori: e.target.value as KategoriTrx | '' })}>
                <option value="">Semua kategori</option>
                {kategoriAda.map((k) => <option key={k} value={k}>{LABEL_KATEGORI_TRX[k]}</option>)}
              </select>
            </Bidang>
            <Bidang id="sr-kas" label="Dari/ke kas">
              <select id="sr-kas" className="input" value={saring.kas} onChange={(e) => ubahSaring({ kas: e.target.value as Kas | '' })}>
                <option value="">Tunai dan bank</option><option value="tunai">Tunai</option><option value="bank">Bank</option>
              </select>
            </Bidang>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <p className="mr-auto" role="status"><span className="num">{cocok.length}</span> transaksi · masuk <span className="num">{rp(jumlahJenis('masuk'))}</span> · keluar <span className="num">{rp(jumlahJenis('keluar'))}</span></p>
            {disaring && <button type="button" className="btn btn-sm btn-ghost" onClick={() => ubahSaring(SARINGAN_KOSONG)}>Hapus saringan</button>}
          </div>
        </div>
      )}
      {urut.length === 0 ? <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{semuaUrut.length ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi.'}</p> : (
      <PilihBaris urut={urut.map((t) => t.id)} sebutan="transaksi" label={(id) => `transaksi ${trxPer.get(id)!.uraian}`}
        aksi={(id) => {
          const t = trxPer.get(id)!
          const cetak = (apa: string) => () => navigate(`/proyek/${proyekId}/keuangan/cetak/${apa}/${id}`)
          return aksiAda(boleh && { label: 'Ubah', jalankan: () => void ubah(t) },
            t.jenis === 'keluar' && { label: 'Cetak kuitansi', jalankan: cetak('kuitansi') }, t.jenis === 'keluar' && { label: `Cetak ${BUKTI[jenisBukti(t.nominal)]}`, jalankan: cetak('bukti') },
            t.jenis === 'masuk' && { label: 'Cetak surat dana masuk', jalankan: cetak('dana-masuk') }, boleh && hapusSatu(`Hapus transaksi ${t.uraian}`, () => void jalankan(() => hapusTransaksi(id))))
        }}
        aksiBanyak={boleh ? hapusBanyak('transaksi', hapusTransaksi, jalankan) : undefined}
        salin={{
          kepala: ['Tanggal', 'Jenis', 'Kategori', 'Kas', 'Uraian', 'Penerima', 'Nomor bukti', 'Nominal (Rp)'],
          baris: (id) => { const t = trxPer.get(id)!; return [formatTanggal(t.tanggal), t.jenis === 'masuk' ? 'Masuk' : t.jenis === 'pindah' ? 'Pindah buku' : 'Keluar', LABEL_KATEGORI_TRX[t.kategori], t.jenis === 'pindah' ? `${t.kas} ke ${t.ke_kas}` : t.kas, t.uraian, t.penerima, t.nomor_bukti, t.nominal] },
        }}>
      {(pilihan) => (<>
      <div className="flex justify-end">{pilihan.tombol(true)}</div>
      {urut.map((t) => {
        const pj = d.pajak.filter((p) => p.transaksi_id === t.id)
        return (
          <div key={t.id} {...pilihan.baris(t.id, 'list-row space-y-1')}>
            <div className="flex flex-wrap items-center gap-2">
              {pilihan.centangan(t.id)}
              <span className={`badge ${t.jenis === 'masuk' ? 'ok' : t.jenis === 'pindah' ? 'info' : 'warn'}`}>{t.jenis === 'masuk' ? 'Masuk' : t.jenis === 'pindah' ? 'Pindah buku' : LABEL_KATEGORI_TRX[t.kategori]}</span>
              <span className="mr-auto">{t.uraian}</span>
              <span className="num font-semibold">{rp(t.nominal)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <span>{formatTanggal(t.tanggal)} · {t.jenis === 'pindah' ? `${t.kas} → ${t.ke_kas}` : t.kas}{t.penerima && ` · ${t.penerima}`}</span>
              {pj.map((p) => (
                <span key={p.id} className="badge">{LABEL_PAJAK[p.jenis]} {rp(p.nominal)} · {p.disetor_pada ? `disetor ${formatTanggal(p.disetor_pada)}` : 'belum disetor'}
                  {boleh && !p.disetor_pada && <button type="button" className="btn btn-sm btn-ghost ml-1" onClick={() => void setor(p.id, t.id)}>Tandai disetor</button>}
                </span>
              ))}
              <span className="ml-auto flex gap-1">
                {t.jenis === 'keluar' && <Link className="btn btn-sm btn-ghost" to={`/proyek/${proyekId}/keuangan/cetak/kuitansi/${t.id}`}>Kuitansi</Link>}
                {t.jenis === 'keluar' && <Link className="btn btn-sm btn-ghost" to={`/proyek/${proyekId}/keuangan/cetak/bukti/${t.id}`}>Cetak {BUKTI[jenisBukti(t.nominal)]}</Link>}
                {boleh && <button type="button" className="btn btn-sm btn-ghost" onClick={() => void ubah(t)}>Ubah</button>}
                {t.jenis === 'masuk' && <Link className="btn btn-sm btn-ghost" to={`/proyek/${proyekId}/keuangan/cetak/dana-masuk/${t.id}`}>Surat dana masuk</Link>}
                {boleh && <TombolHapus label={`Hapus transaksi ${t.uraian}`} onClick={() => void jalankan(() => hapusTransaksi(t.id))} />}
              </span>
            </div>
          </div>
        )
      })}
      {cocok.length > batas && <div className="flex justify-center"><button type="button" className="btn" onClick={() => setBatas(batas + PER_TAMPIL)}>Tampilkan {Math.min(PER_TAMPIL, cocok.length - batas)} lagi</button></div>}
      </>)}
      </PilihBaris>
      )}
    </div>
  )
}

// ---------- Upah ----------
const tambahHari = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

function TabUpah({ proyekId, d, boleh, jalankan }: { proyekId: string; d: DataKeuangan; boleh: boolean; jalankan: Jalankan }) {
  const [baru, setBaru] = useState({ nama: '', jenis: 'pekerja' as JenisTenaga, upah: '' })
  const [awal, setAwal] = useState(tambahHari(hariIniIso(), -6))
  const tanggal = Array.from({ length: 7 }, (_, i) => tambahHari(awal, i))
  const pekerjaPer = new Map(d.pekerja.map((p) => [p.id, p]))
  const hari = new Map(d.hariKerja.map((h) => [`${h.pekerja_id}|${h.tanggal}`, h.hari]))
  return (
    <div className="space-y-3">
      {boleh && (
        <div className="card grid gap-3 sm:grid-cols-4 items-end">
          <Bidang id="pk-nama" label="Nama pekerja"><input id="pk-nama" className="input" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} /></Bidang>
          <Bidang id="pk-jenis" label="Jenis">
            <select id="pk-jenis" className="input" value={baru.jenis} onChange={(e) => setBaru({ ...baru, jenis: e.target.value as JenisTenaga })}>
              {JENIS_TENAGA.map((j) => <option key={j} value={j}>{LABEL_TENAGA[j]}</option>)}
            </select>
          </Bidang>
          <Bidang id="pk-upah" label="Upah harian (Rp)"><InputRupiah id="pk-upah" value={baru.upah} onChange={(e) => setBaru({ ...baru, upah: e.target.value })} /></Bidang>
          <button type="button" className="btn" onClick={() => {
            const u = parseRupiah(baru.upah)
            if (!baru.nama.trim() || u === null) return
            void jalankan(() => tambahPekerja({ proyek_id: proyekId, nama: baru.nama.trim(), jenis: baru.jenis, upah_harian: u })).then((ok) => { if (ok) setBaru({ nama: '', jenis: baru.jenis, upah: baru.upah }) })
          }}>Tambah pekerja</button>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <Bidang id="pk-awal" label="Minggu mulai tanggal"><input id="pk-awal" type="date" className="input" value={awal} onChange={(e) => setAwal(e.target.value)} /></Bidang>
      </div>
      <PilihBaris urut={d.pekerja.map((p) => p.id)} sebutan="pekerja" label={(id) => pekerjaPer.get(id)!.nama}
        aksi={(id) => aksiAda(boleh && hapusSatu(`Hapus pekerja ${pekerjaPer.get(id)!.nama}`, () => void jalankan(() => hapusPekerja(id))))}
        aksiBanyak={boleh ? hapusBanyak('pekerja', hapusPekerja, jalankan) : undefined}
        salin={{ kepala: ['Pekerja', 'Jenis', 'Upah harian (Rp)', ...tanggal.map(formatTanggal)], baris: (id) => { const p = pekerjaPer.get(id)!; return [p.nama, LABEL_TENAGA[p.jenis], p.upah_harian, ...tanggal.map((t) => hari.get(`${id}|${t}`))] } }}>
      {(pilihan) => (<>
      {d.pekerja.length > 0 && <div className="flex justify-end">{pilihan.tombol()}</div>}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: 'var(--bg-table-head)' }}>
              {pilihan.kepala}
              <th className="p-2 text-left">Pekerja</th>
              {tanggal.map((t) => <th key={t} className="p-2 num">{t.slice(8)}/{t.slice(5, 7)}</th>)}
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {d.pekerja.map((p) => (
              <tr key={p.id} {...pilihan.baris(p.id)} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                {pilihan.kotak(p.id)}
                <td className="p-2">{p.nama}<br /><span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{LABEL_TENAGA[p.jenis]} · {rp(p.upah_harian)}</span></td>
                {tanggal.map((t) => {
                  const v = hari.get(`${p.id}|${t}`)
                  return (
                    <td key={t} className="p-1">
                      <select aria-label={`Hari kerja ${p.nama} ${t}`} className="input" style={{ minWidth: '4.2rem' }} disabled={!boleh} value={v === undefined ? '' : String(v)}
                        onChange={(e) => void jalankan(() => setHariKerja(p.id, proyekId, t, e.target.value === '' ? null : Number(e.target.value)))}>
                        <option value="">–</option><option value="0.5">½</option><option value="1">1</option><option value="1.5">1½</option>
                      </select>
                    </td>
                  )
                })}
                <td className="p-2">{boleh && <TombolHapus label={`Hapus pekerja ${p.nama}`} onClick={() => void jalankan(() => hapusPekerja(p.id))} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {d.pekerja.length === 0 && <p className="text-sm p-2" style={{ color: 'var(--text-secondary)' }}>Belum ada pekerja.</p>}
      </div>
      </>)}
      </PilihBaris>
    </div>
  )
}

// ---------- Transport ----------
function TabTransport({ proyekId, d, boleh, jalankan }: { proyekId: string; d: DataKeuangan; boleh: boolean; jalankan: Jalankan }) {
  const navigate = useNavigate()
  const urut = [...d.transport].sort((a, b) => b.tanggal.localeCompare(a.tanggal))
  const per = new Map(urut.map((t) => [t.id, t]))
  const orang = (id: string) => d.penerima.filter((p) => p.transport_id === id).length
  const [f, setF] = useState({ tanggal: hariIniIso(), kegiatan: '', nominal: '', penerima: '' })
  return (
    <div className="space-y-3">
      {boleh && (
        <div className="card grid gap-3 sm:grid-cols-3 items-end">
          <Bidang id="tp-tanggal" label="Tanggal"><input id="tp-tanggal" type="date" className="input" value={f.tanggal} onChange={(e) => setF({ ...f, tanggal: e.target.value })} /></Bidang>
          <Bidang id="tp-kegiatan" label="Kegiatan"><input id="tp-kegiatan" className="input" value={f.kegiatan} onChange={(e) => setF({ ...f, kegiatan: e.target.value })} /></Bidang>
          <Bidang id="tp-nominal" label="Transport per orang (Rp)"><InputRupiah id="tp-nominal" value={f.nominal} onChange={(e) => setF({ ...f, nominal: e.target.value })} /></Bidang>
          <div className="sm:col-span-3">
            <Bidang id="tp-penerima" label="Penerima (satu per baris: Nama - Jabatan)">
              <textarea id="tp-penerima" className="input" rows={4} value={f.penerima} onChange={(e) => setF({ ...f, penerima: e.target.value })} />
            </Bidang>
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <button type="button" className="btn" onClick={() => {
              const n = parseRupiah(f.nominal)
              const penerima = f.penerima.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => { const [nama, ...j] = x.split(' - '); return { nama: nama.trim(), jabatan: j.join(' - ').trim() } })
              if (!f.kegiatan.trim() || !n || !penerima.length) return
              void jalankan(() => tambahTransport({ proyek_id: proyekId, tanggal: f.tanggal, kegiatan: f.kegiatan.trim(), nominal_per_orang: n }, penerima))
                .then((ok) => { if (ok) setF({ ...f, kegiatan: '', penerima: '' }) })
            }}>Simpan daftar transport</button>
          </div>
        </div>
      )}
      {d.transport.length === 0 && <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Belum ada daftar transport.</p>}
      {urut.length > 0 && (
      <PilihBaris urut={urut.map((t) => t.id)} sebutan="daftar transport" label={(id) => `transport ${per.get(id)!.kegiatan}`}
        aksi={(id) => aksiAda({ label: 'Cetak daftar', jalankan: () => navigate(`/proyek/${proyekId}/keuangan/cetak/transport/${id}`) },
          boleh && hapusSatu(`Hapus transport ${per.get(id)!.kegiatan}`, () => void jalankan(() => hapusTransport(id))))}
        aksiBanyak={boleh ? hapusBanyak('daftar transport', hapusTransport, jalankan) : undefined}
        salin={{ kepala: ['Tanggal', 'Kegiatan', 'Penerima (orang)', 'Per orang (Rp)', 'Jumlah (Rp)'], baris: (id) => { const t = per.get(id)!; return [formatTanggal(t.tanggal), t.kegiatan, orang(id), t.nominal_per_orang, orang(id) * t.nominal_per_orang] } }}>
      {(pilihan) => (<>
      <div className="flex justify-end">{pilihan.tombol(true)}</div>
      {urut.map((t) => {
        const n = orang(t.id)
        return (
          <div key={t.id} {...pilihan.baris(t.id, 'list-row flex flex-wrap items-center gap-2 text-sm')}>
            {pilihan.centangan(t.id)}
            <span className="mr-auto">{formatTanggal(t.tanggal)} · {t.kegiatan} · {n} orang</span>
            <span className="num">{rp(n * t.nominal_per_orang)}</span>
            <Link className="btn btn-sm btn-ghost" to={`/proyek/${proyekId}/keuangan/cetak/transport/${t.id}`}>Cetak daftar</Link>
            {boleh && <TombolHapus label={`Hapus transport ${t.kegiatan}`} onClick={() => void jalankan(() => hapusTransport(t.id))} />}
          </div>
        )
      })}
      </>)}
      </PilihBaris>
      )}
    </div>
  )
}

// ---------- Aktual & plafon (Admin/TL) ----------
function TabAktual({ proyekId, d, jalankan }: { proyekId: string; d: DataKeuangan; jalankan: Jalankan }) {
  const [pl, setPl] = useState({ nama: '', plafon: '' })
  const [f, setF] = useState({ pelaksana_id: '', tanggal: hariIniIso(), uraian: '', kategori: 'bahan', nominal: '' })
  const urut = [...d.aktual].sort((a, b) => b.tanggal.localeCompare(a.tanggal))
  const per = new Map(urut.map((a) => [a.id, a]))
  const pelaksana = (id: string) => d.pelaksana.find((p) => p.id === id)?.nama
  const pilih = f.pelaksana_id || d.pelaksana[0]?.id || ''
  return (
    <div className="space-y-3">
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Hanya terlihat oleh Admin dan Team Leader. Tidak masuk buku resmi sekolah.</p>
      <div className="card grid gap-3 sm:grid-cols-3 items-end">
        <Bidang id="pl-nama" label="Nama pelaksana"><input id="pl-nama" className="input" value={pl.nama} onChange={(e) => setPl({ ...pl, nama: e.target.value })} /></Bidang>
        <Bidang id="pl-plafon" label="Plafon (Rp)"><InputRupiah id="pl-plafon" value={pl.plafon} onChange={(e) => setPl({ ...pl, plafon: e.target.value })} /></Bidang>
        <button type="button" className="btn" onClick={() => {
          const n = parseRupiah(pl.plafon)
          if (!pl.nama.trim() || n === null) return
          void jalankan(() => tambahPelaksana({ proyek_id: proyekId, nama: pl.nama.trim(), plafon: n })).then((ok) => { if (ok) setPl({ nama: '', plafon: '' }) })
        }}>Tambah pelaksana</button>
      </div>
      {d.pelaksana.map((p) => {
        const s = sisaPlafon(p, d.aktual)
        return (
          <div key={p.id} className="card space-y-1">
            <div className="flex flex-wrap gap-2"><span className="font-semibold mr-auto">{p.nama}</span><span className="num">{rp(s.terpakai)} dari {rp(p.plafon)}</span></div>
            <div style={{ height: 8, background: 'var(--bg-hover)', borderRadius: 4 }}>
              <div style={{ width: `${Math.min(100, s.persen)}%`, height: 8, borderRadius: 4, background: s.persen > 100 ? 'var(--crit)' : s.persen > 85 ? 'var(--mild)' : 'var(--accent-primary)' }} />
            </div>
            <p className="text-xs num" style={{ color: 'var(--text-secondary)' }}>Sisa {rp(s.sisa)} ({s.persen}%)</p>
          </div>
        )
      })}
      {d.pelaksana.length > 0 && (
        <div className="card grid gap-3 sm:grid-cols-5 items-end">
          <Bidang id="ak-pl" label="Pelaksana">
            <select id="ak-pl" className="input" value={pilih} onChange={(e) => setF({ ...f, pelaksana_id: e.target.value })}>{d.pelaksana.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</select>
          </Bidang>
          <Bidang id="ak-tanggal" label="Tanggal"><input id="ak-tanggal" type="date" className="input" value={f.tanggal} onChange={(e) => setF({ ...f, tanggal: e.target.value })} /></Bidang>
          <Bidang id="ak-uraian" label="Uraian"><input id="ak-uraian" className="input" value={f.uraian} onChange={(e) => setF({ ...f, uraian: e.target.value })} /></Bidang>
          <Bidang id="ak-kategori" label="Kategori">
            <select id="ak-kategori" className="input" value={f.kategori} onChange={(e) => setF({ ...f, kategori: e.target.value })}>
              {(['bahan', 'upah', 'alat', 'transport', 'operasional', 'lainnya'] as KategoriTrx[]).map((k) => <option key={k} value={k}>{LABEL_KATEGORI_TRX[k]}</option>)}
            </select>
          </Bidang>
          <Bidang id="ak-nominal" label="Nominal (Rp)"><InputRupiah id="ak-nominal" value={f.nominal} onChange={(e) => setF({ ...f, nominal: e.target.value })} /></Bidang>
          <div className="sm:col-span-5 flex justify-end">
            <button type="button" className="btn" onClick={() => {
              const n = parseRupiah(f.nominal)
              if (!f.uraian.trim() || !n) return
              void jalankan(() => tambahAktual({ proyek_id: proyekId, pelaksana_id: pilih, tanggal: f.tanggal, uraian: f.uraian.trim(), kategori: f.kategori, nominal: n }))
                .then((ok) => { if (ok) setF({ ...f, uraian: '', nominal: '' }) })
            }}>Catat pengeluaran aktual</button>
          </div>
        </div>
      )}
      {urut.length > 0 && (
      <PilihBaris urut={urut.map((a) => a.id)} sebutan="pengeluaran" label={(id) => `pengeluaran ${per.get(id)!.uraian}`}
        aksi={(id) => [hapusSatu(`Hapus pengeluaran ${per.get(id)!.uraian}`, () => void jalankan(() => hapusAktual(id)))]}
        aksiBanyak={hapusBanyak('pengeluaran', hapusAktual, jalankan)}
        salin={{ kepala: ['Tanggal', 'Uraian', 'Pelaksana', 'Kategori', 'Nominal (Rp)'], baris: (id) => { const a = per.get(id)!; return [formatTanggal(a.tanggal), a.uraian, pelaksana(a.pelaksana_id), LABEL_KATEGORI_TRX[a.kategori as KategoriTrx] ?? a.kategori, a.nominal] } }}>
      {(pilihan) => (<>
      <div className="flex justify-end">{pilihan.tombol(true)}</div>
      {urut.map((a) => (
        <div key={a.id} {...pilihan.baris(a.id, 'list-row flex items-center gap-2 text-sm')}>
          {pilihan.centangan(a.id)}
          <span className="mr-auto">{formatTanggal(a.tanggal)} · {a.uraian} · {pelaksana(a.pelaksana_id)}</span>
          <span className="num">{rp(a.nominal)}</span>
          <TombolHapus label={`Hapus pengeluaran ${a.uraian}`} onClick={() => void jalankan(() => hapusAktual(a.id))} />
        </div>
      ))}
      </>)}
      </PilihBaris>
      )}
    </div>
  )
}
