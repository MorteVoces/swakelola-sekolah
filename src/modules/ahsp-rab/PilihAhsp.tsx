import { useState } from 'react'
import type { AhspLengkap } from './api-pustaka'

/** Label pilihan analisa: "[Kode] - Nama pekerjaan"; sumber = resmi (pustaka acuan daerah) atau custom. */
export const labelAhsp = (a: Pick<AhspLengkap, 'kode' | 'uraian'>) => `[${a.kode}] - ${a.uraian}`

export function PilihAhsp({ ahsp, onPilih, onBatal, sumber, onTambahBaru }: {
  ahsp: AhspLengkap[]; onPilih: (a: AhspLengkap) => void; onBatal?: () => void; sumber?: (a: AhspLengkap) => 'resmi' | 'custom'
  /** Bila diisi: tombol "Tambah analisa baru" (membuat analisa di AHSP custom dengan teks pencarian sebagai uraian awal). */
  onTambahBaru?: (cari: string) => void
}) {
  const [cari, setCari] = useState('')
  const [saring, setSaring] = useState<'semua' | 'resmi' | 'custom'>('semua')
  const q = cari.trim().toLowerCase()
  const cocok = q ? ahsp.filter((a) => a.kode.toLowerCase().includes(q) || a.uraian.toLowerCase().includes(q)) : []
  const hasil = cocok.filter((a) => saring === 'semua' || !sumber || sumber(a) === saring).slice(0, 30)
  const jumlah = (j: 'resmi' | 'custom') => (sumber ? cocok.filter((a) => sumber(a) === j).length : 0)
  return (
    <div className="list-row space-y-2">
      <div className="flex gap-2 items-end">
        <div className="grow">
          <label className="label" htmlFor="pilih-ahsp">Cari AHSP</label>
          <input id="pilih-ahsp" className="input" autoFocus value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Kode atau uraian" />
        </div>
        {onBatal && <button type="button" className="btn" onClick={onBatal}>Batal</button>}
      </div>
      {sumber && (
        <div role="radiogroup" aria-label="Sumber analisa" className="flex flex-wrap gap-2">
          {(['semua', 'resmi', 'custom'] as const).map((j) => (
            <label key={j} className={`seg-btn cursor-pointer${saring === j ? ' is-active' : ''}`}>
              <input type="radio" name="sumber-ahsp" className="sr-only" checked={saring === j} onChange={() => setSaring(j)} />
              {j === 'semua' ? 'Semua' : j === 'resmi' ? `Resmi daerah (${jumlah('resmi')})` : `Custom (${jumlah('custom')})`}
            </label>
          ))}
        </div>
      )}
      {q && hasil.length === 0 && (
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {onTambahBaru ? `Belum ada analisa "${cari.trim()}" di AHSP resmi maupun custom.` : 'Tidak ada AHSP yang cocok. Tambahkan di Pustaka AHSP.'}
        </p>
      )}
      <div className="flex flex-col gap-1">
        {hasil.map((a) => (
          <button key={a.id} type="button" className="btn btn-ghost justify-start text-left" style={{ height: 'auto', padding: '6px 10px', whiteSpace: 'normal' }}
            onClick={() => onPilih(a)}>
            <span>{labelAhsp(a)}</span> <span style={{ color: 'var(--text-secondary)' }}>({a.satuan})</span>
            {sumber && <span className={`badge ${sumber(a) === 'custom' ? 'warn' : 'ok'} ml-1`}>{sumber(a) === 'custom' ? 'Custom' : 'Resmi'}</span>}
          </button>
        ))}
      </div>
      {onTambahBaru && (
        <button type="button" className="btn btn-sm" onClick={() => onTambahBaru(cari.trim())}>Tambah analisa baru</button>
      )}
    </div>
  )
}
