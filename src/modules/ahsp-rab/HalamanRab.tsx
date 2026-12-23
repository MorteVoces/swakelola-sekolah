// Halaman RAB: kepala (status, impor, ekspor, minta dicek), pita status, lalu lembar RAB atau rekap.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Undo2 } from 'lucide-react'
import { GalatMuat } from '../../layout/GalatMuat'
import { useSesi } from '../../auth/useSesi'
import { formatRupiah } from '../../lib/format'
import { usePanduan } from '../../layout/panduan'
import { useToast } from '../../layout/Toast'
import { useBackup } from '../cco/api-backup'
import { useJabatan } from '../tim/useJabatan'
import { hitungRab } from './ahsp-core'
import { useAhsp, usePustaka, type AhspLengkap } from './api-pustaka'
import { ajukanRab, bukaKembaliRab, kembalikanRab, sahkanRab, simpanPengaturan, sinkronNilaiKontrak, tarikRab, useLapanganMulai, useRab, type DataRab } from './api-rab'
import { ImporExcel } from './ImporExcel'
import { LembarRab } from './LembarRab'
import { tanpaAnalisa } from './lembar-core'
import { PengaturanHarga } from './PengaturanHarga'
import { PitaStatusRab } from './PitaStatusRab'
import { keBarisRab } from './rab-data'
import { rekapRab } from './rab-tabel-core'
import { BADGE_TAHAP, belumSiapDicek, hakRab, LABEL_TAHAP, tahapRab } from './status-rab-core'
import { TabRekap } from './TabRekap'
import { TombolEksporRab } from './TombolEksporRab'
import { useLembarRab } from './useLembarRab'

const KUNCI_KODE = 'rab-tampil-kode'
const bacaTampilKode = () => { try { return localStorage.getItem(KUNCI_KODE) === '1' } catch { return false } }

/** Angka yang dipakai status dan nilai kontrak: total, nilai dengan PPN dibulatkan, dan alasan belum siap. */
function hitungKontrak(d: DataRab) {
  const hasil = hitungRab(keBarisRab(d.item, d.komponen))
  const nilai = hasil.lengkap && d.item.length
    ? Number(rekapRab(d.menu, hasil, { aktif: d.pengaturan?.ppn_aktif ?? true, persen: Number(d.pengaturan?.ppn_persen ?? 11) }).dibulatkan) : null
  return { hasil, nilai, belumSiap: belumSiapDicek({ jumlahItem: d.item.length, tanpaAnalisa: d.item.filter(tanpaAnalisa).length, hargaLengkap: hasil.lengkap }) }
}

export function HalamanRab() {
  const { id } = useParams()
  const proyekId = id!
  const q = useRab(proyekId)
  if (q.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat RAB" />
  if (!q.data) return <GalatMuat teks="RAB tidak bisa dimuat." />
  return <IsiHalaman key={proyekId} data={q.data} muatUlang={q.refetch} />
}

function IsiHalaman({ data: server, muatUlang: refetch }: { data: DataRab; muatUlang: () => Promise<{ data?: DataRab; error?: unknown }> }) {
  const proyekId = server.proyek.id
  const qc = useQueryClient()
  const toast = useToast()
  const panduan = usePanduan()
  const qBackup = useBackup(proyekId)
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const qAhsp = useAhsp()
  const daftarPustaka = usePustaka().data ?? []
  const [galat, setGalat] = useState<string | null>(null)
  const [proses, setProses] = useState(false)
  const [ubahHarga, setUbahHarga] = useState(false)
  const [tampilKode, setTampilKode] = useState(bacaTampilKode)
  const [sp, setSp] = useSearchParams()
  const bagian: 'rab' | 'rekap' = sp.get('tab') === 'rekap' ? 'rekap' : 'rab'

  const muatUlang = useCallback(async (): Promise<DataRab> => {
    const r = await refetch()
    if (r.error || !r.data) throw new Error('RAB terbaru tidak bisa dimuat. Periksa sinyal lalu coba lagi.')
    return r.data
  }, [refetch])
  const hidup = useLembarRab(server, muatUlang)
  const data = hidup.tampil
  const { hasil, nilai, belumSiap } = useMemo(() => hitungKontrak(data), [data])

  const tl = !!pengguna?.team_leader
  const tahap = tahapRab(server.proyek)
  const lapanganMulai = useLapanganMulai(proyekId, tahap === 'terkunci').data ?? true
  const hak = hakRab({ tahap, jabatan, teamLeader: tl, lapanganMulai })
  const atur = server.pengaturan
  const adaPpn = atur?.ppn_aktif ?? true

  // Analisa yang boleh dipakai proyek: kumpulan resmi pilihannya + custom (RAB lama tanpa pilihan: semua)
  const acuan = atur?.pustaka_id ?? null
  const custom = new Set(daftarPustaka.filter((x) => x.jenis === 'custom').map((x) => x.id))
  const semuaAhsp = qAhsp.data ?? []
  const ahsp = semuaAhsp.filter((a) => !acuan || a.pustaka_id === acuan || custom.has(a.pustaka_id))
  const sumber = (a: AhspLengkap) => (custom.has(a.pustaka_id) ? 'custom' as const : 'resmi' as const)
  const dariBackup = useMemo(() => new Set((qBackup.data ?? []).filter((x) => x.jenis === 'rencana').map((x) => x.rab_item_id)), [qBackup.data])

  const jalankan = async (f: () => Promise<void>): Promise<boolean> => {
    setGalat(null)
    setProses(true)
    try {
      await f()
      await Promise.all([qc.invalidateQueries({ queryKey: ['rab', proyekId] }), qc.invalidateQueries({ queryKey: ['proyek'] })])
      return true
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal menyimpan')
      return false
    } finally {
      setProses(false)
    }
  }

  // Nilai kontrak proyek mengikuti total RAB (PPN, dibulatkan) selama draf; dikirim sekali per perubahan yang sudah tersimpan.
  const terkirim = useRef<number | null>(null)
  useEffect(() => {
    if (!hak.ubah || hidup.kotor || nilai === null || nilai === Number(server.proyek.nilai_bantuan ?? -1) || terkirim.current === nilai) return
    const t = setTimeout(() => {
      terkirim.current = nilai
      void sinkronNilaiKontrak(proyekId, nilai).then(() => qc.invalidateQueries({ queryKey: ['proyek'] })).catch(() => { terkirim.current = null })
    }, 800)
    return () => clearTimeout(t)
  }, [hak.ubah, hidup.kotor, nilai, server.proyek.nilai_bantuan, proyekId, qc])

  const berhasil = useRef(false)
  /** Minta dicek dan kunci selalu memakai angka terbaru dari server, bukan yang tersimpan di layar. */
  const denganNilaiTerbaru = (f: (nilai: number) => Promise<boolean>) => jalankan(async () => {
    const k = hitungKontrak(await muatUlang())
    if (k.belumSiap || k.nilai === null) throw new Error(`${k.belumSiap ?? 'Harga belum lengkap'}. Periksa RAB lagi.`)
    berhasil.current = await f(k.nilai)
  })
  const minta = async () => {
    const ok = await denganNilaiTerbaru(async (n) => {
      if (!window.confirm(`Minta pengawas mengecek RAB ini? Nilai kontraknya ${formatRupiah(n)}. RAB tidak bisa diubah selama dicek, tapi bisa ditarik kembali.`)) return false
      await ajukanRab(proyekId, n)
      return true
    })
    if (ok && berhasil.current) toast.tampilkan({ teks: 'RAB dikirim untuk dicek', durasi: 4000 })
  }
  const kunci = async () => {
    const ok = await denganNilaiTerbaru(async (n) => {
      if (!window.confirm(`Kunci RAB dengan nilai kontrak ${formatRupiah(n)} (${adaPpn ? 'termasuk' : 'tanpa'} PPN, dibulatkan)? Koefisien dan harga dibekukan. Sebelum pekerjaan lapangan mulai, perencana masih bisa membuka kuncinya.`)) return false
      await sahkanRab(proyekId, n)
      return true
    })
    if (ok && berhasil.current) panduan('rab-disahkan', proyekId)
  }
  const buka = () => {
    if (window.confirm(`Buka kunci RAB? Status kembali ke Draf dan harga mengikuti harga dasar terbaru.${lapanganMulai ? '' : ' Kurva S ikut terbuka.'}`)) void jalankan(() => bukaKembaliRab(proyekId))
  }
  const keBagian = (b: 'rab' | 'rekap') => setSp((x) => { const y = new URLSearchParams(x); if (b === 'rekap') y.set('tab', 'rekap'); else y.delete('tab'); return y }, { replace: true })
  const gantiKode = () => { const v = !tampilKode; setTampilKode(v); try { localStorage.setItem(KUNCI_KODE, v ? '1' : '0') } catch { /* tetap berlaku di halaman ini */ } }
  const nilaiTampil = tahap === 'terkunci' && Number(server.proyek.nilai_bantuan) > 0 ? Number(server.proyek.nilai_bantuan) : nilai
  const sibuk = proses || hidup.menyimpan

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold">Rencana Anggaran Biaya</h1>
        <span className={`badge ${BADGE_TAHAP[tahap]}`}>{LABEL_TAHAP[tahap]}</span>
        {atur && (
          <div className="ml-auto flex flex-wrap gap-2">
            {hak.ubah && (
              <ImporExcel proyekId={proyekId} kantorId={pengguna?.kantor_id ?? ''} daerah={atur.daerah} tahun={atur.tahun} pustaka={daftarPustaka} ahsp={qAhsp.data ? ahsp : undefined}
                nonaktif={hidup.kotor} onSelesai={(t) => { toast.tampilkan({ teks: t, durasi: 5000 }); void muatUlang().catch(() => undefined) }} />
            )}
            {data.item.length > 0 && <TombolEksporRab proyekId={proyekId} teks="Ekspor" />}
            {hak.minta && <button type="button" className="btn btn-primary" disabled={sibuk || hidup.kotor || !!belumSiap} title={belumSiap ?? undefined} onClick={() => void minta()}>Minta dicek</button>}
          </div>
        )}
      </div>
      {galat && <p className="field-error" role="alert">{galat}</p>}
      {hidup.galat && (
        <div className="pita-status is-perhatian" role="alert">
          <div className="grow min-w-0"><p className="font-semibold">Perubahan terakhir belum tersimpan</p><p className="text-sm">{hidup.galat}</p></div>
          <button type="button" className="btn" onClick={() => { if (window.confirm('Buang perubahan yang belum tersimpan?')) hidup.buang() }}>Buang perubahan</button>
          <button type="button" className="btn btn-primary" onClick={() => void hidup.cobaLagi()}>Coba simpan lagi</button>
        </div>
      )}
      <PitaStatusRab proyekId={proyekId} tahap={tahap} hak={hak} pengecek={tl || jabatan.includes('pengawas')} diajukanPada={server.proyek.rab_diajukan_pada} catatan={server.proyek.rab_catatan}
        nilai={nilai} nilaiDikirim={Number(server.proyek.nilai_bantuan ?? 0)} belumSiap={belumSiap} lapanganMulai={lapanganMulai} proses={proses}
        onTarik={() => void jalankan(() => tarikRab(proyekId))} onKembalikan={(c) => void jalankan(() => kembalikanRab(proyekId, c))} onKunci={() => void kunci()} onBuka={buka} />

      {!atur ? (
        <PengaturanHarga boleh={hak.ubah} onSimpan={(d, t, pk) => void jalankan(() => simpanPengaturan(proyekId, d, t, pk))} />
      ) : (
        <>
          {hak.ubah && ubahHarga && (
            <PengaturanHarga boleh awal={atur} onBatal={() => setUbahHarga(false)} onSimpan={(d, t, pk) => { setUbahHarga(false); void jalankan(() => simpanPengaturan(proyekId, d, t, pk)) }} />
          )}
          <div className="card panel">
            <dl className="strip-info">
              <div><dt>Sekolah</dt><dd>{server.proyek.nama_sekolah}</dd></div>
              {server.proyek.tahun_anggaran && <div><dt>Tahun anggaran</dt><dd>{server.proyek.tahun_anggaran}</dd></div>}
              <div>
                <dt>Harga dasar daerah</dt>
                <dd>{atur.daerah} {atur.tahun}{hak.ubah && !ubahHarga && <button type="button" className="btn btn-sm btn-ghost" aria-label="Ubah harga dasar daerah" onClick={() => setUbahHarga(true)}>Ubah</button>}</dd>
              </div>
              <div className="strip-nilai">
                <dt>Nilai kontrak{adaPpn ? ', termasuk PPN' : ', tanpa PPN'}{tahap === 'terkunci' ? '' : ' (belum dikunci)'}</dt>
                <dd className="num" data-testid="nilai-kontrak">{nilaiTampil === null ? 'Belum lengkap' : formatRupiah(nilaiTampil)}</dd>
              </div>
            </dl>
            <div className="bilah-tab">
              <div role="tablist" aria-label="Bagian RAB" className="flex">
                {([['rab', 'RAB'], ['rekap', 'Rekap + PPN']] as const).map(([k, t]) => (
                  <button key={k} type="button" role="tab" aria-selected={bagian === k} className={`tab-garis${bagian === k ? ' is-active' : ''}`} onClick={() => keBagian(k)}>{t}</button>
                ))}
              </div>
              {bagian === 'rab' && (
                <div className="ml-auto flex items-center gap-2 text-sm">
                  {hak.ubah && <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label="Urungkan perubahan terakhir" title="Urungkan (Ctrl+Z)" disabled={!hidup.bisaUrung} onClick={hidup.urungkan}><Undo2 aria-hidden="true" strokeWidth={1.75} size={15} /></button>}
                  <button type="button" role="switch" aria-checked={tampilKode} aria-labelledby="rab-kode" className={`saklar${tampilKode ? ' is-on' : ''}`} onClick={gantiKode}><span /></button>
                  <span id="rab-kode">Tampilkan kode analisa</span>
                </div>
              )}
            </div>
            {bagian === 'rekap' ? <TabRekap data={data} hasil={hasil} bolehUbah={hak.ubah} jalankan={jalankan} /> : (
              <LembarRab hidup={hidup} hasil={hasil} bolehUbah={hak.ubah} dariBackup={dariBackup} semuaAhsp={semuaAhsp} ahsp={ahsp} sumber={sumber}
                daerah={atur.daerah} tahun={atur.tahun} pustakaAcuan={acuan} tampilKode={tampilKode} />
            )}
          </div>
        </>
      )}
    </section>
  )
}
