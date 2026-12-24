import { bedaPetugas, jumlahSekolah, tugasBaru, inisial, peranUtama, taruhOrang, terapkanPetugas, type Petugas } from './petugas-core'
const T = (proyek_id: string, pengguna_id: string, jabatan: Petugas['jabatan'] = 'pengawas'): Petugas => ({ proyek_id, pengguna_id, jabatan })
const semua = [T('a', 'u'), T('a', 'u', 'admin'), T('b', 'v')]

test('beda petugas satu jabatan: hanya yang berubah', () => {
  expect(bedaPetugas(semua, 'a', 'pengawas', ['v'])).toEqual({ tambah: [T('a', 'v')], cabut: [T('a', 'u')] })
  expect(bedaPetugas(semua, 'a', 'pengawas', ['u'])).toEqual({ tambah: [], cabut: [] })
})
test('tugas ke banyak sekolah melewati yang sudah ditugasi; jumlah sekolah tidak dobel per jabatan', () => {
  expect(tugasBaru(semua, ['a', 'b'], 'u', 'pengawas')).toEqual([T('b', 'u')])
  expect(jumlahSekolah(semua, 'u', new Set(['a', 'b']))).toBe(1)
  expect(jumlahSekolah(semua, 'u', new Set(['b']))).toBe(0)
})

test('menaruh orang: dari daftar menambah, dari kotak lain memindahkan, di tempat yang sama tidak berubah', () => {
  const a = { proyek_id: 'a', pengguna_id: 'w', jabatan: 'pengawas' as const }
  const b = { ...a, proyek_id: 'b' }
  expect(taruhOrang([a], { id: 'w' }, ['a', 'b'], 'pengawas')).toEqual({ tambah: [b], cabut: [] })
  expect(taruhOrang([a], { id: 'w', asal: a }, ['b'], 'pengawas')).toEqual({ tambah: [b], cabut: [a] })
  expect(taruhOrang([a], { id: 'w', asal: a }, ['a'], 'pengawas')).toBeNull()
  expect(taruhOrang([a, b], { id: 'w', asal: a }, ['b'], 'pengawas')).toEqual({ tambah: [], cabut: [a] })
  expect(terapkanPetugas([a], [b], [a])).toEqual([b])
  expect(terapkanPetugas([b], [b], [])).toEqual([b])
  expect([inisial('Budi Agus Santoso'), inisial(' Rani ')]).toEqual(['BS', 'RA'])
})

test('peran utama: yang diberikan Team Leader menang, lalu jabatan yang paling sering, lalu kosong', () => {
  const t = [T('a', 'u'), T('b', 'u'), T('a', 'u', 'admin')]
  expect(peranUtama({ id: 'u', jabatan_utama: 'perencana' }, t)).toBe('perencana')
  expect(peranUtama({ id: 'u' }, t)).toBe('pengawas')
  expect(peranUtama({ id: 'v', jabatan_utama: null }, t)).toBeNull()
})
