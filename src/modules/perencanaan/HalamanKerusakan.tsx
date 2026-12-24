// Analisis kerusakan: formulir penilaian kerusakan bangunan (sama dengan Excel), satu per lantai tiap bangunan rehabilitasi.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useSesi } from '../../auth/useSesi'
import { Dialog } from '../../layout/Dialog'
import { GalatMuat } from '../../layout/GalatMuat'
import { useRab } from '../ahsp-rab/api-rab'
import { useProyek } from '../proyek/api'
import { hariIniIso } from '../pengawasan/ringkas'
import { bisa } from '../tim/akses-core'
import { useJabatan } from '../tim/useJabatan'
import { useKerusakan } from './api-kerusakan'
import { hapusFormKerusakan, kunciForm, simpanFormKerusakan, useFormKerusakan, type FormKerusakan as Baris, type NilaiForm } from './api-form-kerusakan'
import { hitungForm, persen } from './form-kerusakan-core'
import { FormKerusakan } from './FormKerusakan'
import { FormKerusakanLama } from './FormKerusakanLama'

const MAKS_LANTAI = 20

/** Isian awal form baru: identitas bangunan dari lantai lain, koordinat dari form mana pun di sekolah ini. */
function nilaiAwal(menuId: string, nama: string, form: Baris[], petugas: string): NilaiForm {
  const saudara = form.find((f) => f.menu_id === menuId)?.identitas
  return {
    tanggal_survei: hariIniIso(), isian: {}, sketsa_path: null,
    identitas: { nama_bangunan: nama, petugas, koordinat: form.find((f) => f.identitas.koordinat)?.identitas.koordinat, ...saudara },
  }
}
const nilaiDari = ({ tanggal_survei, identitas, isian, sketsa_path }: Baris): NilaiForm => ({ tanggal_survei, identitas, isian, sketsa_path })

export function HalamanKerusakan() {
  const { id } = useParams()
  const proyekId = id!
  const qc = useQueryClient()
  const [q, setQ] = useSearchParams()
  const { pengguna } = useSesi()
  const jabatan = useJabatan(proyekId)
  const boleh = bisa({ teamLeader: !!pengguna?.team_leader, jabatan }, 'kelola_rab') || !!pengguna?.team_leader
  const qP = useProyek(proyekId)
  const qR = useRab(proyekId)
  const qK = useKerusakan(proyekId)
  const qF = useFormKerusakan(proyekId)
  const [hapus, setHapus] = useState<Baris | null>(null)
  const [proses, setProses] = useState(false)
  // Form dipasang ulang setelah dihapus supaya isian lama tidak tertinggal di layar.
  const [versi, setVersi] = useState(0)
  const [galat, setGalat] = useState<string | null>(null)
  if (qP.isLoading || qR.isLoading || qK.isLoading || qF.isLoading) return <div className="card animate-pulse h-40" aria-label="Memuat" />
  if (!qP.data || !qR.data || !qF.data) return <GalatMuat teks="Analisis kerusakan tidak bisa dimuat." />
  const { proyek } = qP.data
  const form = qF.data
  // Hanya bangunan rehabilitasi; bangunan lain yang terlanjur diisi tetap tampil supaya datanya tidak hilang dari pandangan.
  const menu = [...qR.data.menu].sort((a, b) => a.urutan - b.urutan)
    .filter((m) => m.kategori === 'rehabilitasi' || form.some((f) => f.menu_id === m.id) || qK.data?.some((k) => k.menu_id === m.id))
  const m = menu.find((x) => x.id === q.get('bangunan')) ?? menu[0]
  const milik = m ? form.filter((f) => f.menu_id === m.id).sort((a, b) => a.lantai - b.lantai) : []
  const daftarLantai = milik.length ? milik.map((f) => f.lantai) : [1]
  const lantai = daftarLantai.includes(Number(q.get('lantai'))) ? Number(q.get('lantai')) : daftarLantai[0]
  const baris = milik.find((f) => f.lantai === lantai)
  const lama = m && qK.data?.find((k) => k.menu_id === m.id)
  const buka = (bangunan: string, l = 1) => setQ({ bangunan, lantai: String(l) }, { replace: true })
  const namaMenu = (x: string) => qR.data!.menu.find((y) => y.id === x)?.nama ?? 'Bangunan'
  const jalankan = async (f: () => Promise<void>) => {
    setProses(true); setGalat(null)
    try { await f(); await qc.invalidateQueries({ queryKey: kunciForm(proyekId) }) } catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal menyimpan') } finally { setProses(false) }
  }
  const lantaiBaru = Array.from({ length: MAKS_LANTAI }, (_, i) => i + 1).find((l) => !daftarLantai.includes(l))
  const tambahLantai = () => jalankan(async () => {
    const awal = nilaiAwal(m.id, m.nama, form, pengguna?.nama ?? '')
    // Lantai 1 yang belum pernah disimpan ikut dibuat supaya tabnya tidak hilang.
    if (!milik.length) await simpanFormKerusakan({ proyek_id: proyekId, menu_id: m.id, lantai: 1 }, awal)
    await simpanFormKerusakan({ proyek_id: proyekId, menu_id: m.id, lantai: lantaiBaru! }, awal)
    buka(m.id, lantaiBaru)
  })
  const ringkas = (f: Baris | undefined) => {
    if (!f) return 'belum diisi'
    const h = hitungForm(f.isian)
    return h.kesimpulan ? `${persen(h.total, 2)}, ${h.kesimpulan.toLowerCase()}` : `kurang ${h.belum.length} komponen`
  }
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">Analisis kerusakan</h1>
        {baris && <Link to={`/proyek/${proyekId}/cetak/kerusakan/${baris.id}`} className="btn btn-sm">Cetak form ini</Link>}
        {form.length > 1 && <Link to={`/proyek/${proyekId}/cetak/kerusakan`} className="btn btn-sm btn-ghost">Cetak semua</Link>}
      </div>
      <p className="form-ket">Digunakan untuk: menilai tingkat kerusakan tiap bangunan rehabilitasi sebagai dasar RAB, satu form per lantai.</p>
      {!m && (
        <div className="card space-y-2">
          <p className="text-sm font-semibold">Belum ada bangunan rehabilitasi di RAB</p>
          <p className="text-sm">Tambahkan bangunan berkategori Rehabilitasi di RAB (mis. Gedung B), lalu kembali ke halaman ini. Proyek bangun baru tidak memerlukan penilaian kerusakan.</p>
          <Link to={`/proyek/${proyekId}/rab`} className="btn btn-sm">Buka RAB</Link>
        </div>
      )}
      {m && <>
        <div role="group" aria-label="Bangunan" className="flex flex-wrap gap-2">
          {menu.map((x) => <button key={x.id} type="button" aria-pressed={x.id === m.id} className={`seg-btn${x.id === m.id ? ' is-active' : ''}`} onClick={() => buka(x.id)}>{x.nama}</button>)}
        </div>
        <div role="group" aria-label="Lantai" className="flex flex-wrap items-center gap-2">
          {daftarLantai.map((l) => (
            <button key={l} type="button" aria-pressed={l === lantai} className={`chip-pilih${l === lantai ? ' is-active' : ''}`} onClick={() => buka(m.id, l)}>Lantai {l} <span className="num">({ringkas(milik.find((f) => f.lantai === l))})</span></button>
          ))}
          {boleh && lantaiBaru && <button type="button" className="btn btn-sm" disabled={proses} onClick={() => void tambahLantai()}>Tambah lantai</button>}
          {boleh && baris && <button type="button" className="btn btn-sm btn-ghost" disabled={proses} onClick={() => setHapus(baris)}>Hapus form ini</button>}
        </div>
        {galat && <p className="field-error" role="alert">{galat}</p>}
        <FormKerusakan key={`${m.id}-${lantai}-${versi}`} proyek={proyek} menu={m} lantai={lantai} boleh={boleh} awal={baris ? nilaiDari(baris) : nilaiAwal(m.id, m.nama, form, pengguna?.nama ?? '')}
          salin={form.filter((f) => f.id !== baris?.id && Object.keys(f.isian).length > 0).map((f) => ({ id: f.id, label: `${namaMenu(f.menu_id)}, lantai ${f.lantai}`, nilai: nilaiDari(f) }))} />
        {lama && (
          <details className="card">
            <summary className="font-semibold">Form lama bangunan ini</summary>
            <div className="space-y-3 mt-3">
              <p className="text-sm">Diisi dengan format sebelumnya (11 komponen). Komponennya berbeda, jadi isinya tidak dipindahkan ke form baru. <Link className="underline" to={`/proyek/${proyekId}/cetak/kerusakan-lama`}>Cetak form lama</Link></p>
              <FormKerusakanLama key={m.id} menu={m} proyekId={proyekId} awal={lama} boleh={boleh} />
            </div>
          </details>
        )}
      </>}
      {hapus && (
        <Dialog tanya judul="Hapus form ini?" lebar="max-w-md" onTutup={() => setHapus(null)}>
          <p className="text-sm">Form {namaMenu(hapus.menu_id)} lantai {hapus.lantai} beserta sketsanya dihapus dan tidak bisa dikembalikan.</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setHapus(null)}>Batal</button>
            <button type="button" className="btn btn-danger" onClick={() => { const f = hapus; setHapus(null); void jalankan(() => hapusFormKerusakan(f)).then(() => setVersi((x) => x + 1)) }}>Hapus</button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
