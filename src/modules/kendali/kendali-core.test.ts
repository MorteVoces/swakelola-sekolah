import type { Proyek } from '../../lib/db-types'
import { susunKeputusan, tandaPersiapan, timProyek } from './kendali-core'

const P = (id: string, x: Partial<Proyek> = {}) => ({ id, nama_sekolah: `SDN ${id}`, status_rab: 'disahkan', ...x }) as Proyek

test('keputusan: RAB, CCO, revisi jadwal; paling lama di atas; proyek arsip tidak ikut', () => {
  const r = susunKeputusan([P('a', { status_rab: 'draf', rab_diajukan_pada: '2026-12-03T01:00:00Z' }), P('b'), P('c', { diarsipkan_pada: 'x' })],
    [{ id: 'k', proyek_id: 'b', nomor: 'CCO-01', tanggal: '2026-12-01', alasan: 'Plafon', dibuat_oleh: 'u' }, { id: 'z', proyek_id: 'c', nomor: '', tanggal: '2026-01-01', alasan: '', dibuat_oleh: null }],
    [{ id: 'j', proyek_id: 'b', nomor: 2, alasan: 'Hujan', dibuat_oleh: 'u', dibuat_pada: '2026-12-02T01:00:00Z' }])
  expect(r.map((k) => [k.jenis, k.sekolah, k.judul])).toEqual([['cco', 'SDN b', 'Usulan CCO-01'], ['jadwal', 'SDN b', 'Revisi jadwal #2'], ['rab', 'SDN a', 'RAB menunggu dicek']])
})

test('tanda persiapan: tim kosong, jabatan kosong (petugas nonaktif tidak dihitung), tanggal mulai', () => {
  const orang = [{ id: 'u', nama: 'Budi', aktif: true }, { id: 'v', nama: 'Sari', aktif: false }]
  const tim = timProyek('a', [{ proyek_id: 'a', pengguna_id: 'u', jabatan: 'pengawas' }, { proyek_id: 'a', pengguna_id: 'v', jabatan: 'admin' }, { proyek_id: 'b', pengguna_id: 'u', jabatan: 'perencana' }], orang)
  expect(tim.pengawas).toEqual([{ id: 'u', nama: 'Budi' }])
  expect(tandaPersiapan(P('a', { tanggal_mulai: '2026-12-01' }), tim)).toEqual(['Belum ada perencana', 'Belum ada admin'])
  expect(tandaPersiapan(P('b', { tanggal_mulai: null }), timProyek('x', [], orang))).toEqual(['Belum ada tim', 'Tanggal mulai belum diisi'])
  expect(tandaPersiapan(P('b', { status_rab: 'draf', tanggal_mulai: null }), { perencana: [1], pengawas: [1], admin: [1] })).toEqual([])
})
