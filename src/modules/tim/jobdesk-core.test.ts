import type { Pengguna } from '../../lib/db-types'
import { strukturTim, teksPembagian } from './jobdesk-core'

const O = (id: string, x: Partial<Pengguna> = {}) => ({ id, nama: id.toUpperCase(), aktif: true, team_leader: false, ...x }) as Pengguna
const orang = [O('tl', { team_leader: true }), O('w'), O('r', { jabatan_utama: 'perencana' }), O('x', { aktif: false, jabatan_utama: 'admin' })]
const tugas = [{ proyek_id: 'a', pengguna_id: 'w', jabatan: 'pengawas' as const }, { proyek_id: 'b', pengguna_id: 'w', jabatan: 'pengawas' as const }, { proyek_id: 'arsip', pengguna_id: 'w', jabatan: 'admin' as const }]
const ringkas = (p?: string) => strukturTim(orang, tugas, new Set(['a', 'b']), p).map((k) => [k.peran, ...k.orang.map((o) => `${o.id}${o.sekolah}`)])

test('semua sekolah: peran utama tampil walau belum ada tugas; nonaktif dan proyek arsip tidak dihitung', () => {
  expect(ringkas()).toEqual([['tl', 'tl0'], ['perencana', 'r0'], ['pengawas', 'w2'], ['admin']])
})
test('satu sekolah: hanya yang ditugaskan di sana', () => {
  expect(ringkas('a')).toEqual([['tl', 'tl0'], ['perencana'], ['pengawas', 'w1'], ['admin']])
})
test('teks siap kirim menyebut nama dan rincian tugas', () => {
  const t = teksPembagian('SDN Satu', strukturTim(orang, tugas, new Set(['a']), 'a'))
  expect(t).toContain('Pengawas: W\n- Memeriksa RAB')
  expect(t).toContain('Admin: belum ada')
})
