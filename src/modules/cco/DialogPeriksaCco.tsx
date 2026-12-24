// Team Leader memeriksa isi CCO (semula menjadi, nilai) lalu menyetujui atau mengembalikan dengan catatan.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Dialog } from '../../layout/Dialog'
import { DialogCatatan } from '../../layout/DialogCatatan'
import { GalatMuat } from '../../layout/GalatMuat'
import { tanya } from '../../layout/Tanya'
import { angkaRupiah, formatRupiah, formatTanggal, satuanTampil } from '../../lib/format'
import { useFoto } from '../pengawasan/api-foto'
import { kembalikanCco, setujuiCco, useCco } from './api-cco'
import { nilaiCco } from './cco-core'

const teksVol = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 4 })

export function DialogPeriksaCco({ proyekId, ccoId, onTutup }: { proyekId: string; ccoId: string; onTutup: () => void }) {
  const qc = useQueryClient()
  const q = useCco(proyekId)
  const foto = (useFoto(proyekId).data ?? []).filter((f) => f.pakai?.some((k) => k.cco_id === ccoId)).length
  const [kembalikan, setKembalikan] = useState(false)
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const c = q.data?.cco.find((x) => x.id === ccoId)
  const item = (q.data?.item ?? []).filter((x) => x.cco_id === ccoId)
  const n = nilaiCco(item)
  const selesai = async () => {
    onTutup()
    await Promise.all([['cco', proyekId], ['keputusan'], ['ringkasan', proyekId], ['pengawasan', proyekId]].map((queryKey) => qc.invalidateQueries({ queryKey })))
  }
  const setujui = async () => {
    if (!await tanya('Setujui CCO ini? Setelah disetujui tidak bisa diubah.')) return
    setProses(true); setGalat(null)
    try { await setujuiCco(ccoId); await selesai() } catch (e) { setGalat(e instanceof Error ? e.message : 'Gagal menyetujui') } finally { setProses(false) }
  }
  if (kembalikan) return (
    <DialogCatatan judul={`Kembalikan ${c?.nomor || 'CCO'}`} label="Catatan untuk pengawas" ket="CCO kembali ke Draf. Pengawas melihat catatan ini saat membukanya." ya="Kembalikan" onTutup={() => setKembalikan(false)}
      onKirim={async (t) => { try { await kembalikanCco(ccoId, t); await selesai(); return null } catch (e) { return e instanceof Error ? e.message : 'Gagal mengembalikan' } }} />
  )
  return (
    <Dialog judul={`Periksa ${c?.nomor || 'CCO'}`} onTutup={onTutup}>
      {q.isLoading ? <div className="animate-pulse h-24" aria-label="Memuat CCO" /> : !q.data ? <GalatMuat teks="CCO tidak bisa dimuat." /> : !c ? <p className="text-sm">CCO ini sudah dihapus.</p> : <>
        <p className="text-sm">Alasan: {c.alasan || '—'}</p>
        <p className="form-ket">{formatTanggal(c.tanggal)} · {foto ? `${foto} foto lampiran` : 'Tanpa foto lampiran'}</p>
        {item.length === 0 ? <p className="text-sm">Belum ada item yang berubah.</p> : (
          <div className="lembar-gulir" style={{ maxHeight: '45vh' }}>
            <table className="tabel tabel-rupiah w-full text-sm" aria-label="Item yang berubah" style={{ minWidth: 560 }}>
              <thead><tr><th scope="col" className="kiri">Pekerjaan</th><th scope="col">Sat</th><th scope="col">Semula</th><th scope="col">Menjadi</th><th scope="col" className="kanan">Selisih (Rp)</th></tr></thead>
              <tbody>{item.map((x) => (
                <tr key={x.id}><td className="kiri">{x.uraian}{!x.rab_item_id && <span className="badge ok ml-2">Baru</span>}</td><td>{satuanTampil(x.satuan)}</td><td>{teksVol(x.volume_semula)}</td><td>{teksVol(x.volume_menjadi)}</td><td className="kanan">{angkaRupiah(nilaiCco([x]).bersih)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <p className="text-sm">Tambah <strong className="num">{formatRupiah(n.tambah)}</strong> · Kurang <strong className="num">{formatRupiah(n.kurang)}</strong> · {n.bersih === 0 ? 'nilai kontrak tetap' : <>nilai kontrak {n.bersih > 0 ? 'naik' : 'turun'} <strong className="num">{formatRupiah(Math.abs(n.bersih))}</strong></>}</p>
        {galat && <p className="field-error" role="alert">{galat}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Link to={`/proyek/${proyekId}/cco`} className="btn btn-ghost mr-auto" onClick={onTutup}>Buka halaman CCO</Link>
          {c.status === 'usulan' ? <>
            <button type="button" className="btn" disabled={proses} onClick={() => setKembalikan(true)}>Kembalikan</button>
            <button type="button" className="btn btn-primary" disabled={proses} onClick={() => void setujui()}>{proses ? 'Menyimpan…' : 'Setujui'}</button>
          </> : <p className="form-ket">CCO ini sudah tidak menunggu keputusan.</p>}
        </div>
      </>}
    </Dialog>
  )
}
