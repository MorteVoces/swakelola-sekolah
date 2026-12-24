import { bolehBuatProyek, labelPeran } from './akses-core'
import { bisa } from './akses-core'

test('perencana+pengawas: bisa kelola_rab dan isi_harian, tidak bisa kelola_keuangan', () => {
  const o = { teamLeader: false, jabatan: ['perencana', 'pengawas'] as const }
  expect(bisa({ ...o, jabatan: [...o.jabatan] }, 'kelola_rab')).toBe(true)
  expect(bisa({ ...o, jabatan: [...o.jabatan] }, 'isi_harian')).toBe(true)
  expect(bisa({ ...o, jabatan: [...o.jabatan] }, 'kelola_keuangan')).toBe(false)
  expect(bisa({ ...o, jabatan: [...o.jabatan] }, 'atur_penugasan')).toBe(false)
})

test('tanpa jabatan dan bukan team leader: semua aksi false', () => {
  for (const a of ['ubah_proyek', 'atur_penugasan', 'kelola_rab', 'isi_harian', 'kelola_keuangan'] as const) {
    expect(bisa({ teamLeader: false, jabatan: [] }, a)).toBe(false)
  }
})

test('team leader bisa atur_penugasan dan ubah_proyek walau tanpa jabatan', () => {
  expect(bisa({ teamLeader: true, jabatan: [] }, 'atur_penugasan')).toBe(true)
  expect(bisa({ teamLeader: true, jabatan: [] }, 'ubah_proyek')).toBe(true)
  expect(bisa({ teamLeader: true, jabatan: [] }, 'isi_harian')).toBe(false)
})

test('admin hanya kelola_keuangan', () => {
  expect(bisa({ teamLeader: false, jabatan: ['admin'] }, 'kelola_keuangan')).toBe(true)
  expect(bisa({ teamLeader: false, jabatan: ['admin'] }, 'kelola_rab')).toBe(false)
})

test('unggah_foto: pengawas dan Team Leader, bukan admin', () => {
  expect(bisa({ teamLeader: false, jabatan: ['pengawas'] }, 'unggah_foto')).toBe(true)
  expect(bisa({ teamLeader: false, jabatan: ['admin'] }, 'unggah_foto')).toBe(false)
  expect(bisa({ teamLeader: true, jabatan: [] }, 'unggah_foto')).toBe(true)
})

test('label peran di header: Team Leader dulu, lalu jabatan unik berurutan tetap', () => {
  expect(labelPeran({ teamLeader: true, jabatan: [] })).toBe('Team Leader')
  expect(labelPeran({ teamLeader: false, jabatan: ['pengawas', 'perencana', 'pengawas'] })).toBe('Perencana · Pengawas')
  expect(labelPeran({ teamLeader: true, jabatan: ['admin'] })).toBe('Team Leader · Admin')
  expect(labelPeran({ teamLeader: false, jabatan: [] })).toBe('Belum ditugaskan')
})

test('perencana boleh mengubah identitas proyeknya (proyek yang ia buat atau tugaskan); pengawas & admin tidak', () => {
  expect(bisa({ teamLeader: false, jabatan: ['perencana'] }, 'ubah_proyek')).toBe(true)
  expect(bisa({ teamLeader: false, jabatan: ['pengawas'] }, 'ubah_proyek')).toBe(false)
  expect(bisa({ teamLeader: false, jabatan: ['admin'] }, 'ubah_proyek')).toBe(false)
})

test('boleh membuat proyek: Team Leader, atau perencana di salah satu proyek', () => {
  expect(bolehBuatProyek(true, new Map())).toBe(true)
  expect(bolehBuatProyek(false, new Map([['p1', ['pengawas'], ], ['p2', ['perencana']]]))).toBe(true)
  expect(bolehBuatProyek(false, new Map([['p1', ['pengawas', 'admin']]]))).toBe(false)
  expect(bolehBuatProyek(false, new Map())).toBe(false)
  expect(bolehBuatProyek(false, new Map(), 'perencana')).toBe(true)
  expect(bolehBuatProyek(false, new Map(), 'pengawas')).toBe(false)
  expect(labelPeran({ teamLeader: false, jabatan: [], utama: 'pengawas' })).toBe('Pengawas · belum ditugaskan')
})
