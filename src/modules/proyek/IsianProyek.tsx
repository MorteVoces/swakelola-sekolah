// Potongan bersama form data sekolah: label + isian + galat, dan semua isian per nama field.
import type { ReactNode } from 'react'
import { JENJANG } from '../../lib/db-types'
import type { ProyekInput } from './proyek-core'

export function Field(p: { id: string; label: string; wajib?: boolean; galat?: string; children: ReactNode; catatan?: ReactNode }) {
  return (
    <div>
      <label className="label" htmlFor={p.id}>
        {p.label}
        {p.wajib && <span aria-hidden="true"> *</span>}
      </label>
      {p.children}
      {p.galat && <p id={`${p.id}-galat`} className="field-error">{p.galat}</p>}
      {p.catatan}
    </div>
  )
}

/** Atribut isian yang menyambungkan galat ke pembaca layar. */
export const atributIsian = (id: string, galat?: string) => ({
  id,
  className: `input${galat ? ' input-error' : ''}`,
  'aria-invalid': galat ? true : undefined,
  'aria-describedby': galat ? `${id}-galat` : undefined,
})

type Identitas = Pick<ProyekInput, 'nama_sekolah' | 'npsn' | 'jenjang' | 'tahun_anggaran'>

/** Empat isian identitas: dipakai form proyek baru dan kartu Identitas. */
export function IsianIdentitas({ nilai, onUbah, galat, onSentuh }: {
  nilai: Identitas
  onUbah: (u: Partial<Identitas>) => void
  galat: (k: string) => string | undefined
  onSentuh: (k: string) => void
}) {
  const a = (k: keyof Identitas) => ({ ...atributIsian(k, galat(k)), onBlur: () => onSentuh(k) })
  return (
    <>
      <div className="sm:col-span-2">
        <Field id="nama_sekolah" label="Nama sekolah" wajib galat={galat('nama_sekolah')}>
          <input {...a('nama_sekolah')} value={nilai.nama_sekolah} onChange={(e) => onUbah({ nama_sekolah: e.target.value })} />
        </Field>
      </div>
      <Field id="npsn" label="NPSN" wajib galat={galat('npsn')}>
        <input {...a('npsn')} inputMode="numeric" maxLength={8} value={nilai.npsn} onChange={(e) => onUbah({ npsn: e.target.value.trim() })} />
      </Field>
      <Field id="jenjang" label="Jenjang" wajib galat={galat('jenjang')}>
        <select {...a('jenjang')} value={nilai.jenjang} onChange={(e) => onUbah({ jenjang: e.target.value as ProyekInput['jenjang'] })}>
          <option value="">Pilih jenjang</option>
          {JENJANG.map((j) => <option key={j} value={j}>{j}</option>)}
        </select>
      </Field>
      <Field id="tahun_anggaran" label="Tahun anggaran" wajib galat={galat('tahun_anggaran')}>
        <input {...a('tahun_anggaran')} inputMode="numeric" maxLength={4} value={nilai.tahun_anggaran || ''}
          onChange={(e) => onUbah({ tahun_anggaran: Number(e.target.value.replace(/\D/g, '')) })} />
      </Field>
    </>
  )
}
