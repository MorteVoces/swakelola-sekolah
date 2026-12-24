import type { Proyek } from '../../lib/db-types'
import { GambarBerkas } from './GambarBerkas'

export function judulProgram(p: Pick<Proyek, 'jenjang' | 'tahun_anggaran'>): string[] {
  switch (p.jenjang) {
    case 'SD':
      return [`PROGRAM REVITALISASI SATUAN PENDIDIKAN SEKOLAH DASAR TAHUN ${p.tahun_anggaran}`]
    case 'SMP':
      return [`PROGRAM REVITALISASI SATUAN PENDIDIKAN SEKOLAH MENENGAH PERTAMA TAHUN ${p.tahun_anggaran}`]
    case 'SMA':
      return [`PROGRAM REVITALISASI SATUAN PENDIDIKAN SEKOLAH MENENGAH ATAS TAHUN ${p.tahun_anggaran}`]
    case 'SLB':
      return [
        `PROGRAM REVITALISASI SATUAN PENDIDIKAN TAHUN ${p.tahun_anggaran}`,
        'DIREKTORAT PENDIDIKAN KHUSUS DAN PENDIDIKAN LAYANAN KHUSUS',
      ]
    case 'TK-PAUD':
      return [`PROGRAM REVITALISASI SATUAN PENDIDIKAN PAUD TAHUN ${p.tahun_anggaran}`]
  }
}

export function KopSekolah({ proyek }: { proyek: Proyek }) {
  return (
    <header className="kop">
      {proyek.logo_path && <GambarBerkas path={proyek.logo_path} alt={`Logo ${proyek.nama_sekolah}`} className="kop-logo" />}
      {judulProgram(proyek).map((b) => <p key={b} className="kop-judul">{b}</p>)}
      <table className="kop-info">
        <tbody>
          <tr><td>Nama Sekolah</td><td>:</td><td>{proyek.nama_sekolah}</td></tr>
          <tr><td>NPSN</td><td>:</td><td>{proyek.npsn}</td></tr>
          <tr><td>Kabupaten/Kota</td><td>:</td><td>{proyek.kabupaten ?? '……'}</td></tr>
          <tr><td>Provinsi</td><td>:</td><td>{proyek.provinsi ?? '……'}</td></tr>
        </tbody>
      </table>
    </header>
  )
}

/** Kop surat sekolah (surat keluar sekolah, mis. surat dana masuk): logo, instansi, nama sekolah, alamat & kontak. */
export function KopSurat({ proyek }: { proyek: Proyek }) {
  const instansi = (proyek.kop_instansi ?? '').split('\n').map((b) => b.trim()).filter(Boolean)
  const alamat = [proyek.alamat, proyek.desa, proyek.kecamatan, proyek.kabupaten, proyek.provinsi].filter(Boolean).join(', ')
  const kontak = [proyek.telepon ? `Telp. ${proyek.telepon}` : '', proyek.email ? `Email: ${proyek.email}` : ''].filter(Boolean).join(' · ')
  return (
    <header className="kop-surat">
      {proyek.logo_path && <GambarBerkas path={proyek.logo_path} alt={`Logo ${proyek.nama_sekolah}`} className="kop-surat-logo" />}
      <div className="kop-surat-teks">
        {instansi.map((b) => <p key={b} className="kop-surat-instansi">{b}</p>)}
        <p className="kop-surat-nama">{proyek.nama_sekolah.toUpperCase()}</p>
        <p>NPSN {proyek.npsn}{alamat ? ` · ${alamat}` : ''}</p>
        {kontak && <p>{kontak}</p>}
      </div>
    </header>
  )
}
