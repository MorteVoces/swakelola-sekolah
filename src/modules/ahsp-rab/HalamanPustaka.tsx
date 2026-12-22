import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Pustaka } from '../../lib/db-types'
import { TabAhsp } from './TabAhsp'
import { TabMaterialUpah } from './TabMaterialUpah'
import {
  buatPustaka, useAhsp, useBolehKelolaPustaka, useDaerahTahun,
  useHargaDasar, usePustaka, useSumberDaya,
} from './api-pustaka'


const segarkanPustaka = (qc: ReturnType<typeof useQueryClient>) =>
  // RAB draf memakai harga & koefisien pustaka: ikut disegarkan supaya total (dan konfirmasi pengesahan) tidak basi.
  qc.invalidateQueries({ predicate: (q) => ['pustaka', 'sumber_daya', 'harga_dasar', 'ahsp', 'rab'].includes(String(q.queryKey[0])) })

/** /pustaka → daftar set AHSP; /pustaka/:pustakaId → isi satu set. */
export function HalamanPustaka() {
  const { pustakaId } = useParams()
  return pustakaId ? <DetailPustaka pustakaId={pustakaId} /> : <DaftarPustaka />
}

/** Dari menu proyek (Analisa) tautan tetap di dalam proyek; dari menu utama di /pustaka. */
function useDasarPustaka() {
  const { id } = useParams()
  return id ? `/proyek/${id}/analisa` : '/pustaka'
}

function DaftarPustaka() {
  const dasar = useDasarPustaka()
  const qc = useQueryClient()
  const nav = useNavigate()
  const boleh = useBolehKelolaPustaka()
  const qP = usePustaka()
  const qSd = useSumberDaya()
  const qA = useAhsp()
  const daftar = [...(qP.data ?? [])].sort((a, b) => Number(a.jenis === 'custom') - Number(b.jenis === 'custom') || a.nama.localeCompare(b.nama))
  const hitung = (id: string, xs: { pustaka_id: string }[] | undefined) => (xs ?? []).filter((x) => x.pustaka_id === id).length
  return (
    <section className="space-y-4">
      <h1 className="text-lg font-semibold">Pustaka AHSP</h1>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
        Pilih set AHSP untuk melihat sumber daya, harga, dan analisanya. Setiap proyek memakai satu set acuan; pekerjaan yang tidak ada di acuan dianalisa di set Custom.
      </p>
      {qP.isLoading && <div className="card animate-pulse h-20" aria-label="Memuat pustaka" />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {daftar.map((x) => (
          <Link key={x.id} to={`${dasar}/${x.id}`} className="list-row block space-y-1">
            <span className="flex items-start gap-2">
              <span className="font-semibold" style={{ overflowWrap: 'anywhere' }}>{x.jenis === 'custom' ? 'Custom (di luar acuan)' : x.nama}</span>
              <span className={`badge ${x.jenis === 'custom' ? 'warn' : 'ok'} ml-auto`}>{x.jenis === 'custom' ? 'Custom' : 'Resmi'}</span>
            </span>
            <span className="block text-xs num" style={{ color: 'var(--text-secondary)' }}>
              {hitung(x.id, qA.data)} AHSP · {hitung(x.id, qSd.data)} sumber daya
            </span>
            <span className="block text-xs" style={{ color: 'var(--text-secondary)' }}>
              {x.jenis === 'custom' ? 'Analisa sendiri untuk item baru, dipakai bersama semua perencana kantor; harga mengikuti daerah & tahun proyek.' : 'Acuan harga & koefisien resmi daerah.'}
            </span>
          </Link>
        ))}
      </div>
      {boleh && daftar.length > 0 && (
        <PustakaBaru kantorId={daftar[0].kantor_id} onDibuat={(x) => { void segarkanPustaka(qc); nav(`${dasar}/${x.id}`) }} />
      )}
    </section>
  )
}

function DetailPustaka({ pustakaId }: { pustakaId: string }) {
  const dasar = useDasarPustaka()
  const qc = useQueryClient()
  const boleh = useBolehKelolaPustaka()
  const qDt = useDaerahTahun()
  const [daerah, setDaerah] = useState('')
  const [tahun, setTahun] = useState(new Date().getFullYear())
  const [tab, setTab] = useState<'sd' | 'ahsp'>('sd')
  const qP = usePustaka()
  const daftarPustaka = qP.data ?? []
  const pustaka = daftarPustaka.find((x) => x.id === pustakaId)

  useEffect(() => {
    const pertama = qDt.data?.[0]
    if (pertama && !daerah) {
      setDaerah(pertama.daerah)
      setTahun(pertama.tahun)
    }
  }, [qDt.data, daerah])

  const qSd = useSumberDaya()
  const qH = useHargaDasar(daerah, tahun)
  const qA = useAhsp()
  const harga = useMemo(() => new Map((qH.data ?? []).map((h) => [h.sumber_daya_id, BigInt(h.harga)])), [qH.data])
  const semuaSd = qSd.data ?? []
  const sdPustaka = semuaSd.filter((x) => x.pustaka_id === pustaka?.id)
  const ahspPustaka = (qA.data ?? []).filter((x) => x.pustaka_id === pustaka?.id)
  const segarkan = () => segarkanPustaka(qc)

  if (!qP.isLoading && !pustaka) {
    return (
      <section className="space-y-3">
        <p className="list-row text-sm" role="alert">Pustaka tidak ditemukan.</p>
        <Link to={dasar} className="btn btn-sm">Semua pustaka</Link>
      </section>
    )
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto space-y-1">
          <Link to={dasar} className="btn btn-sm btn-ghost">Semua pustaka</Link>
          <h1 className="text-lg font-semibold" style={{ overflowWrap: 'anywhere' }}>{pustaka ? (pustaka.jenis === 'custom' ? 'Custom (di luar acuan)' : pustaka.nama) : 'Pustaka AHSP'}</h1>
        </div>
        <div>
          <label className="label" htmlFor="pk-daerah">Daerah harga</label>
          <input id="pk-daerah" className="input" list="pk-daerah-list" value={daerah} onChange={(e) => setDaerah(e.target.value)} />
          <datalist id="pk-daerah-list">
            {[...new Set((qDt.data ?? []).map((d) => d.daerah))].map((d) => <option key={d} value={d} />)}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="pk-tahun">Tahun</label>
          <input id="pk-tahun" className="input num w-24" inputMode="numeric" value={tahun}
            onChange={(e) => setTahun(Number(e.target.value.replace(/\D/g, '')) || 0)} />
        </div>
      </div>

      {pustaka && (
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {pustaka.jenis === 'custom'
            ? 'Set Custom: analisa sendiri untuk pekerjaan yang tidak ada di pustaka acuan. Komponennya boleh memakai sumber daya pustaka mana pun.'
            : `Pustaka acuan ${pustaka.nama}. Proyek memilih satu pustaka acuan di halaman RAB.`}
        </p>
      )}

      <div role="tablist" className="flex gap-2">
        <button role="tab" type="button" aria-selected={tab === 'sd'} className={`seg-btn${tab === 'sd' ? ' is-active' : ''}`} onClick={() => setTab('sd')}>Material dan Upah</button>
        <button role="tab" type="button" aria-selected={tab === 'ahsp'} className={`seg-btn${tab === 'ahsp' ? ' is-active' : ''}`} onClick={() => setTab('ahsp')}>AHSP</button>
      </div>

      {!pustaka ? (
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Memuat pustaka…</p>
      ) : tab === 'sd' ? (
        <TabMaterialUpah pustaka={pustaka} sd={sdPustaka} harga={harga} boleh={boleh} daerah={daerah} tahun={tahun} segarkan={segarkan} />
      ) : (
        <TabAhsp pustaka={pustaka} ahsp={ahspPustaka} sd={semuaSd} harga={harga} boleh={boleh} daerah={daerah.trim()} tahun={tahun} segarkan={segarkan} />
      )}
    </section>
  )
}

function PustakaBaru({ kantorId, onDibuat }: { kantorId: string; onDibuat: (p: Pustaka) => void }) {
  const [buka, setBuka] = useState(false)
  const [nama, setNama] = useState('')
  const [galat, setGalat] = useState<string | null>(null)
  if (!buka) return <button type="button" className="btn btn-sm" onClick={() => setBuka(true)}>Pustaka acuan baru</button>
  async function simpan() {
    if (!nama.trim()) return setGalat('Nama wajib diisi, mis. SE 30/2025 Jawa Barat')
    try {
      onDibuat(await buatPustaka(kantorId, nama.trim()))
      setBuka(false)
      setNama('')
      setGalat(null)
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal membuat pustaka')
    }
  }
  return (
    <div className="list-row flex flex-wrap items-end gap-2">
      <div className="grow">
        <label className="label" htmlFor="pk-baru">Nama pustaka acuan</label>
        <input id="pk-baru" className="input" value={nama} placeholder="SE 30/2025 Jawa Barat" onChange={(e) => setNama(e.target.value)} />
        {galat && <p className="field-error">{galat}</p>}
      </div>
      <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
      <button type="button" className="btn btn-primary" onClick={() => void simpan()}>Simpan pustaka</button>
    </div>
  )
}
