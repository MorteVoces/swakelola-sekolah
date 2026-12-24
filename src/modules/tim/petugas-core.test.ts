import { bedaPetugas, jumlahSekolah, tugasBaru, type Petugas } from './petugas-core'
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
