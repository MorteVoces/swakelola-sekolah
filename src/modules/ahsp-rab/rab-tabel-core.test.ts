import { describe, expect, test } from 'vitest'
import type { RabItem, RabMenu } from '../../lib/db-types'
import type { HasilRab } from './ahsp-core'
import { hurufMenu, judulMenu, rekapRab, susunTabelRab } from './rab-tabel-core'

const menu: RabMenu = { id: 'm1', proyek_id: 'p', urutan: 1, kategori: 'rehabilitasi', nama: 'Ruang Kelas 1', jumlah: 1, satuan: 'Ruang', dibuat_oleh: null }
const item = (id: string, uraian: string, urutan: number): RabItem => ({
  id, proyek_id: 'p', menu_id: 'm1', urutan, ahsp_id: 'a', uraian, satuan: 'm2', volume: 1, harga_manual: null, dibuat_oleh: null,
})
const isi = [item('i1', 'Pemasangan rangka atap baja ringan', 1), item('i2', 'Pemasangan atap genteng', 2), item('i3', 'Pemasangan plafon gypsum', 3)]
const hasil: HasilRab = {
  baris: isi.map((i) => ({ id: i.id, hargaSatuan: 100n, jumlah: 100n, kurang: [] })),
  perMenu: { m1: 300n }, total: 300n, lengkap: true, bobot: { i1: 33_333_333n, i2: 33_333_333n, i3: 33_333_334n },
}

describe('hurufMenu', () => {
  test('A sampai Z lalu AA', () => {
    expect(hurufMenu(0)).toBe('A')
    expect(hurufMenu(25)).toBe('Z')
    expect(hurufMenu(26)).toBe('AA')
  })
})

describe('susunTabelRab', () => {
  test('satu daftar: menu, kelompok, item, satu baris tambah di akhir menu', () => {
    const t = susunTabelRab([menu], isi, hasil, true)
    expect(t.map((b) => b.jenis)).toEqual(['menu', 'kelompok', 'item', 'item', 'kelompok', 'item', 'tambah'])
    expect(t.filter((b) => b.jenis === 'kelompok').map((b) => b.nomor)).toEqual(['I', 'II'])
    const terakhir = t.filter((b) => b.jenis === 'item').at(-1)!
    expect(terakhir.nomor).toBe('1')
    expect(t[0]).toMatchObject({ jenis: 'menu', nomor: 'A', jumlah: 300n })
    expect(t.find((b) => b.jenis === 'tambah')).toMatchObject({ menuId: 'm1' })
  })

  test('tanpa hak ubah tidak ada baris tambah', () => {
    expect(susunTabelRab([menu], isi, hasil, false).some((b) => b.jenis === 'tambah')).toBe(false)
  })

  test('menu kosong tetap punya baris tambah bila boleh ubah', () => {
    const t = susunTabelRab([menu], [], { ...hasil, perMenu: {}, total: 0n, baris: [], bobot: {} }, true)
    expect(t.map((b) => b.jenis)).toEqual(['menu', 'tambah'])
  })
})

describe('susunTabelRab: judul › sub judul › judul kecil', () => {
  const k = (id: string, kelompok: string, urutan: number): RabItem => ({ ...item(id, id, urutan), kelompok })
  const xs = [k('a', 'Pekerjaan beton › Sloof', 1), k('b', 'Pekerjaan tanah', 2), k('c', 'Pekerjaan beton › Kolom › Kolom utama', 3), k('d', 'Pekerjaan beton › Sloof', 4)]
  const h: HasilRab = { baris: xs.map((i) => ({ id: i.id, hargaSatuan: 10n, jumlah: 10n, kurang: [] })), perMenu: { m1: 40n }, total: 40n, lengkap: true, bobot: {} }

  test('judul yang sama tetap berkumpul walau item berselang; nomor I / a / a.1, item bernomor per kelompok terdalam', () => {
    const t = susunTabelRab([menu], xs, h, false)
    const kep = t.filter((b) => b.jenis === 'kelompok') as Extract<ReturnType<typeof susunTabelRab>[number], { jenis: 'kelompok' }>[]
    expect(kep.map((b) => [b.tingkat, b.nomor, b.nama, b.jumlah])).toEqual([
      [1, 'I', 'Pekerjaan beton', 30n], [2, 'a', 'Sloof', 20n], [2, 'b', 'Kolom', 10n], [3, 'b.1', 'Kolom utama', 10n],
      [1, 'II', 'Pekerjaan tanah', 10n],
    ])
    expect(t.filter((b) => b.jenis === 'item').map((b) => (b as { id: string; nomor: string }).id + b.nomor)).toEqual(['a1', 'd2', 'c1', 'b1'])
  })

  test('judul baru yang belum berisi item tampil dengan baris tambah di bawahnya; baris tambah di kelompok yang dipilih', () => {
    const t = susunTabelRab([menu], xs, h, true, { bakal: [{ menuId: 'm1', jalur: 'Pekerjaan beton › Balok' }, { menuId: 'm1', jalur: 'Pekerjaan atap' }], tambahDi: { menuId: 'm1', jalur: 'Pekerjaan tanah' } })
    const urut = t.map((b) => (b.jenis === 'kelompok' ? `K:${b.jalur}` : b.jenis === 'tambah' ? `T:${b.kelompok ?? ''}` : b.jenis))
    expect(urut).toEqual(['menu',
      'K:Pekerjaan beton', 'K:Pekerjaan beton › Sloof', 'item', 'item', 'K:Pekerjaan beton › Kolom', 'K:Pekerjaan beton › Kolom › Kolom utama', 'item',
      'K:Pekerjaan beton › Balok', 'T:Pekerjaan beton › Balok',
      'K:Pekerjaan tanah', 'item', 'T:Pekerjaan tanah',
      'K:Pekerjaan atap', 'T:Pekerjaan atap',
      'T:'])
  })
})

describe('judulMenu', () => {
  test('kategori · nama (jumlah satuan)', () => {
    expect(judulMenu(menu)).toBe('Rehabilitasi · Ruang Kelas 1 (1 ruang)')
  })
})

describe('rekapRab', () => {
  test('PPN mati: total = jumlah, dibulatkan ke bawah ribuan', () => {
    const r = rekapRab([menu], { ...hasil, perMenu: { m1: 291_746_584n }, total: 291_746_584n }, { aktif: false, persen: 11 })
    expect(r).toMatchObject({ ppn: 0n, total: 291_746_584n, dibulatkan: 291_746_000n })
    expect(r.baris[0]).toMatchObject({ nomor: 'A', jumlah: 291_746_584n })
    expect(r.terbilang).toMatch(/^Dua Ratus Sembilan Puluh Satu Juta Tujuh Ratus Empat Puluh Enam Ribu Rupiah$/)
  })

  test('PPN aktif 11%', () => {
    const r = rekapRab([menu], { ...hasil, perMenu: { m1: 1_000_000n }, total: 1_000_000n }, { aktif: true, persen: 11 })
    expect(r).toMatchObject({ ppn: 110_000n, total: 1_110_000n })
  })
})
