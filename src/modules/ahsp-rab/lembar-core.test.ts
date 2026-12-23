import { adaSelisih, bacaPapanKlip, bolehSub, hapusBaris, isiBlok, jadikan, keIsiDb, keLembar, larangan, normalkan, pindahBaris, selisihDb, susunTampilan, tambahBaris, tempel, terapkanSelisih, ujungJudul, ubahItem, ubahKategori, ubahNama, type IsiRabDb, type Lembar } from './lembar-core'

const m = (id: string, urutan: number, nama: string, judul_draf: string[] = []) => ({ id, urutan, nama, kategori: 'rehabilitasi' as const, jumlah: 1, satuan: 'Ruang', judul_draf })
const it = (id: string, menu_id: string, urutan: number, uraian: string, kelompok = '') => ({ id, menu_id, urutan, uraian, kelompok, satuan: 'm2', volume: '1.0000', ahsp_id: 'a1', harga_manual: null })
const DB: IsiRabDb = {
  menu: [m('m1', 1, 'Kelas 1'), m('m2', 2, 'Toilet')],
  item: [it('i1', 'm1', 1, 'Pasang bata'), it('i2', 'm1', 2, 'Plester dinding'), it('i3', 'm1', 5, 'Kabel', 'Pekerjaan listrik › Instalasi'), it('i4', 'm2', 1, 'Pasang kloset')],
}
/** Bentuk ringkas: ruang [..], judul #/##, item apa adanya. */
const teks = (l: Lembar) => l.map((b) => (b.jenis === 'ruang' ? `[${b.nama}]` : b.jenis === 'judul' ? `${'#'.repeat(b.tingkat)} ${b.nama}` : b.uraian))
const L = keLembar(DB)
const id = (l: Lembar, t: string) => l[teks(l).indexOf(t)].id

test('RAB dari database menjadi lembar berjenjang dan kembali tanpa perubahan', () => {
  expect(teks(L)).toEqual(['[Kelas 1]', '# Pekerjaan dinding', 'Pasang bata', 'Plester dinding', '# Pekerjaan listrik', '## Instalasi', 'Kabel', '[Toilet]', '# Pekerjaan sanitasi', 'Pasang kloset'])
  expect(adaSelisih(selisihDb(DB, keIsiDb(L, DB)))).toBe(false)
})

test('mengubah satu volume hanya mengirim volume baris itu', () => {
  const u = ubahItem(L, 'i2', { volume: '12.5' })!
  expect(selisihDb(DB, keIsiDb(u.lembar, DB))).toEqual({ menu: [], item: [{ id: 'i2', volume: '12.5' }], hapus_item: [], hapus_menu: [] })
  expect(ubahItem(L, 'i2', { volume: '1' })).toBeNull()
})

test('mengubah uraian tidak memindahkan item ke judul tebakan lain', () => {
  const u = ubahNama(L, 'i1', 'Pasang keramik')!
  expect(teks(u.lembar).slice(0, 4)).toEqual(['[Kelas 1]', '# Pekerjaan dinding', 'Pasang keramik', 'Plester dinding'])
  expect(selisihDb(DB, keIsiDb(u.lembar, DB)).item).toEqual([{ id: 'i1', kelompok: 'Pekerjaan dinding', uraian: 'Pasang keramik' }])
})

test('mengganti nama judul mengganti kelompok semua isinya', () => {
  const u = ubahNama(L, id(L, '# Pekerjaan listrik'), 'Pekerjaan elektrikal')!
  expect(u.fokus).toBe('m1:Pekerjaan elektrikal')
  expect(selisihDb(DB, keIsiDb(u.lembar, DB)).item).toEqual([{ id: 'i3', kelompok: 'Pekerjaan elektrikal › Instalasi' }])
})

test('RAB kosong: ketikan pertama jadi ruang (kategori ditebak), berikutnya item di judul tebakan, lalu tetap di judul itu', () => {
  let l = tambahBaris([], null, 'Rehab Ruang Kelas 1')!.lembar
  expect(l[0]).toMatchObject({ jenis: 'ruang', kategori: 'rehabilitasi', satuan: 'Ruang' })
  l = tambahBaris(l, null, 'Pasang plafon gypsum')!.lembar
  const u = tambahBaris(l, null, 'Papan nama')!
  expect(teks(u.lembar)).toEqual(['[Rehab Ruang Kelas 1]', '# Pekerjaan plafon', 'Pasang plafon gypsum', 'Papan nama'])
  expect(u.lembar.find((b) => b.id === u.fokus)).toMatchObject({ uraian: 'Papan nama', volume: '0', ahsp_id: null, harga_manual: 0 })
})

test('jadikan judul di tengah: item di bawahnya ikut; judul kosong tetap tersimpan di tempatnya', () => {
  const l = tambahBaris(L, 'i1', 'Pekerjaan plester')!
  const u = jadikan(l.lembar, l.fokus!, 'judul')!
  expect(teks(u.lembar).slice(1, 5)).toEqual(['# Pekerjaan dinding', 'Pasang bata', '# Pekerjaan plester', 'Plester dinding'])
  const a = tambahBaris(L, 'i2', 'Pekerjaan atap')!
  const k = jadikan(a.lembar, a.fokus!, 'judul')!
  expect(teks(k.lembar).slice(3, 6)).toEqual(['Plester dinding', '# Pekerjaan atap', '# Pekerjaan listrik'])
  const db = keIsiDb(k.lembar, DB)
  expect(db.menu[0].judul_draf).toEqual(['Pekerjaan dinding', 'Pekerjaan atap', 'Pekerjaan listrik', 'Pekerjaan listrik › Instalasi'])
  expect(teks(keLembar(db))).toEqual(teks(k.lembar))
  // judul kosong diisi: urutan paksa tidak perlu lagi
  expect(keIsiDb(tambahBaris(k.lembar, k.fokus, 'Genteng')!.lembar, db).menu[0].judul_draf).toEqual([])
})

test('jadikan ruang memindahkan baris di bawahnya ke ruang baru; jadikan item menggabungkannya kembali', () => {
  const u = jadikan(L, id(L, '# Pekerjaan listrik'), 'ruang')!
  expect(teks(u.lembar).slice(4, 7)).toEqual(['[Pekerjaan listrik]', '# Instalasi', 'Kabel'])
  const db = keIsiDb(u.lembar, DB)
  expect(selisihDb(DB, db)).toMatchObject({ item: [{ id: 'i3', menu_id: u.fokus, urutan: 1, kelompok: 'Instalasi' }], hapus_menu: [] })
  const k = jadikan(u.lembar, 'm2', 'item')!
  expect(selisihDb(DB, keIsiDb(k.lembar, DB)).hapus_menu).toEqual(['m2'])
})

test('larangan: baris pertama harus ruang, sub judul perlu judul', () => {
  expect(larangan(L, 'm1', 'item')).toBe('Baris pertama harus ruang')
  expect(larangan(L, id(L, '# Pekerjaan dinding'), 'sub')).toBe('Sub judul perlu judul di atasnya')
  expect(larangan(L, 'i1', 'sub')).toBeNull()
  expect(jadikan(L, 'm1', 'judul')).toBeNull()
})

test('pindah item: dalam judul, melewati judul, dan melewati ruang; tidak keluar batas', () => {
  const urut = (l: Lembar) => teks(l).filter((t) => !t.startsWith('#'))
  expect(urut(pindahBaris(L, 'i2', -1)!.lembar)).toEqual(['[Kelas 1]', 'Plester dinding', 'Pasang bata', 'Kabel', '[Toilet]', 'Pasang kloset'])
  expect(teks(pindahBaris(L, 'i2', 1)!.lembar).slice(1, 5)).toEqual(['# Pekerjaan dinding', 'Pasang bata', '# Pekerjaan listrik', 'Plester dinding'])
  const naik = pindahBaris(L, 'i4', -1)!
  expect(teks(naik.lembar)).toEqual(['[Kelas 1]', '# Pekerjaan dinding', 'Pasang bata', 'Plester dinding', '# Pekerjaan listrik', '## Instalasi', 'Kabel', 'Pasang kloset', '[Toilet]', '# Pekerjaan sanitasi'])
  expect(teks(pindahBaris(L, 'i3', 1)!.lembar).slice(-4)).toEqual(['[Toilet]', '# Pekerjaan sanitasi', 'Kabel', 'Pasang kloset'])
  expect(pindahBaris(L, 'i4', 1)).toBeNull()
})

test('item pertama di judul pertama ruang pertama tidak bisa naik lagi', () => {
  expect(pindahBaris(L, 'i1', -1)).toBeNull()
})

test('pindah judul dan ruang membawa isinya', () => {
  const j = pindahBaris(L, id(L, '# Pekerjaan listrik'), -1)!
  expect(teks(j.lembar).slice(0, 6)).toEqual(['[Kelas 1]', '# Pekerjaan listrik', '## Instalasi', 'Kabel', '# Pekerjaan dinding', 'Pasang bata'])
  expect(teks(normalkan(j.lembar))).toEqual(teks(j.lembar))
  expect(pindahBaris(L, id(L, '# Pekerjaan dinding'), -1)).toBeNull()
  const r = pindahBaris(L, 'm1', 1)!
  expect(teks(r.lembar)[0]).toBe('[Toilet]')
  expect(selisihDb(DB, keIsiDb(r.lembar, DB)).menu).toEqual([{ id: 'm1', urutan: 3 }])
})

test('hapus judul/ruang beserta isinya; jumlah isi diketahui untuk konfirmasi', () => {
  expect([isiBlok(L, 'm1'), isiBlok(L, id(L, '# Pekerjaan dinding')), isiBlok(L, 'i1')]).toEqual([3, 2, 0])
  const u = hapusBaris(L, 'm1')!
  expect(selisihDb(DB, keIsiDb(u.lembar, DB))).toEqual({ menu: [], item: [], hapus_item: ['i1', 'i2', 'i3'], hapus_menu: ['m1'] })
})

test('urungkan hapus = menyimpan kembali baris dengan id yang sama', () => {
  const db = keIsiDb(hapusBaris(L, 'i1')!.lembar, DB)
  expect(selisihDb(db, keIsiDb(L, db)).item).toContainEqual(expect.objectContaining({ baru: true, id: 'i1', uraian: 'Pasang bata', urutan: 1 }))
})

test('urungkan hanya membalik perubahannya sendiri; tambahan orang lain tetap ada', () => {
  const sesudah = keIsiDb(hapusBaris(L, 'm1')!.lembar, DB)
  const orangLain = { ...sesudah, item: [...sesudah.item, it('i9', 'm2', 2, 'Pasang kran')] }
  const balik = terapkanSelisih(orangLain, selisihDb(sesudah, DB))
  expect(balik.item.map((i) => i.id).sort()).toEqual(['i1', 'i2', 'i3', 'i4', 'i9'])
  expect(teks(keLembar({ ...balik, item: balik.item.filter((i) => i.id !== 'i9') }))).toEqual(teks(L))
})

test('nomor dan jumlah harga tiap tingkat', () => {
  const t = susunTampilan(L, new Map([['i1', 100n], ['i2', 20n], ['i3', 3n], ['i4', 5n]]))
  expect(t.map((x) => `${x.nomor}=${x.jumlah}`)).toEqual(['A=123', 'I=120', '1=100', '2=20', 'II=3', 'a=3', '1=3', 'B=5', 'I=5', '1=5'])
  expect(t.at(-1)!.ruang).toBe('m2')
})

test('tempel di baris sisipan masuk tepat di bawah baris itu', () => {
  expect(teks(tempel(L, null, 'uraian', [['Baru 1'], ['Baru 2']], 'i1')!.lembar).slice(2, 6)).toEqual(['Pasang bata', 'Baru 1', 'Baru 2', 'Plester dinding'])
})

test('tempel dari Excel di baris kosong: nomor dikenali, baris tanpa satuan dan volume jadi judul, harga diabaikan', () => {
  const sel = bacaPapanKlip('A\tRuang Kelas 2\r\nI\tPekerjaan plafon\t\t\t\r\n1\tPasang plafon\tm2\t48,5\t72.500\r\n2\t"Lisplang ""GRC"""\t36\tm1\r\n')
  const u = tempel(L, null, 'uraian', sel)!
  expect(teks(u.lembar).slice(-4)).toEqual(['[Ruang Kelas 2]', '# Pekerjaan plafon', 'Pasang plafon', 'Lisplang "GRC"'])
  expect(u.lembar.slice(-2)).toMatchObject([{ satuan: 'm2', volume: '48.5', harga_manual: 0 }, { satuan: 'm1', volume: '36' }])
  expect(u).toMatchObject({ baris: 4, dilewati: 0 })
})

test('tempel satu kolom nama = semua item; tempel volume menimpa item ke bawah melewati judul', () => {
  expect(teks(tempel(L, null, 'uraian', bacaPapanKlip('Saklar\nStop kontak'))!.lembar).slice(-2)).toEqual(['Saklar', 'Stop kontak'])
  const v = tempel(L, 'i2', 'volume', [['5'], ['6,5'], ['x'], ['9']])!
  const vol = (i: string) => (v.lembar.find((b) => b.id === i) as { volume: string }).volume
  expect([vol('i1'), vol('i2'), vol('i3'), vol('i4')]).toEqual(['1', '5', '6.5', '1'])
  expect(v.dilewati).toBe(2)
})

test('tempel ke RAB kosong selalu punya ruang', () => {
  expect(teks(tempel([], null, 'uraian', [['Pasang bata', 'm2', '3']])!.lembar)).toEqual(['[Pekerjaan]', '# Pekerjaan dinding', 'Pasang bata'])
})

describe('menambah di akhir isi judul', () => {
  // [Kelas 1] # dinding (bata, plester) # listrik ## Instalasi (Kabel) [Toilet] # … (kloset)
  test('tiap judul berisi item atau kosong punya ujung; judul yang hanya berisi sub judul dan bagian terakhir tidak', () => {
    expect([...ujungJudul(L)].map(([akhir, k]) => [akhir, k.nama])).toEqual([['i2', 'Pekerjaan dinding'], ['i3', 'Instalasi']])
    const kosong = tambahBaris(L, 'i2', 'Pekerjaan atap', 'judul')!
    expect(ujungJudul(kosong.lembar).get(kosong.fokus!)).toMatchObject({ nama: 'Pekerjaan atap' })
    expect(ujungJudul([]).size).toBe(0)
  })

  test('item masuk ke judul itu; sub judul menjadi bagiannya', () => {
    expect(teks(tambahBaris(L, 'i2', 'Acian')!.lembar).slice(1, 5)).toEqual(['# Pekerjaan dinding', 'Pasang bata', 'Plester dinding', 'Acian'])
    const u = tambahBaris(L, 'i2', 'Finishing', 'sub')!
    expect(teks(u.lembar).slice(3, 6)).toEqual(['Plester dinding', '## Finishing', '# Pekerjaan listrik'])
    expect(u.lembar.find((b) => b.id === u.fokus)).toMatchObject({ nama: 'Finishing' })
  })

  test('judul dan ruang baru tidak merebut sub judul atau judul yang sudah ada', () => {
    const l = tambahBaris(L, id(L, '# Pekerjaan listrik'), 'Panel')!.lembar
    const panel = id(l, 'Panel')
    expect(teks(tambahBaris(l, panel, 'Pekerjaan atap', 'judul')!.lembar).slice(4, 9)).toEqual(['# Pekerjaan listrik', 'Panel', '## Instalasi', 'Kabel', '# Pekerjaan atap'])
    const r = teks(tambahBaris(L, 'i2', 'Kelas 2', 'ruang')!.lembar)
    expect(r.slice(4, 9)).toEqual(['# Pekerjaan listrik', '## Instalasi', 'Kabel', '[Kelas 2]', '[Toilet]'])
  })

  test('di antara dua item, judul baru mengambil item di bawahnya', () => {
    expect(teks(tambahBaris(L, 'i1', 'Plesteran', 'judul')!.lembar).slice(1, 5)).toEqual(['# Pekerjaan dinding', 'Pasang bata', '# Plesteran', 'Plester dinding'])
  })

  test('sub judul hanya bila ada judul di ruangnya', () => {
    expect(bolehSub(L, 'i2')).toBe(true)
    expect(bolehSub(L, 'm2')).toBe(false)
    expect(bolehSub(tambahBaris(L, null, 'Kelas 3', 'ruang')!.lembar, null)).toBe(false)
  })

  test('tempelan berisi item lalu judul: item masuk judul itu, judulnya tidak merebut isi lain', () => {
    const l = tambahBaris(L, id(L, '# Pekerjaan listrik'), 'Panel')!.lembar
    const u = tempel(l, null, 'uraian', [['Saklar', 'bh', '2'], ['Pekerjaan atap', '', ''], ['Genteng', 'm2', '10']], id(l, 'Panel'))!
    expect(teks(u.lembar).slice(4, 11)).toEqual(['# Pekerjaan listrik', 'Panel', 'Saklar', '## Instalasi', 'Kabel', '# Pekerjaan atap', 'Genteng'])
  })
})

test('ganti kategori ruang: satuan bawaan ikut, jumlah dan satuan yang ditentukan sendiri tetap', () => {
  expect(ubahKategori(L, 'm1', 'persiapan')!.lembar[0]).toMatchObject({ kategori: 'persiapan', jumlah: 1, satuan: 'Ls' })
  const impor = keLembar({ menu: [{ ...m('m1', 1, 'Kelas'), jumlah: 3, satuan: 'Lokal' }], item: [] })
  expect(ubahKategori(impor, 'm1', 'bangun_baru')!.lembar[0]).toMatchObject({ kategori: 'bangun_baru', jumlah: 3, satuan: 'Lokal' })
  expect(ubahKategori(L, 'm1', 'rehabilitasi')).toBeNull()
})
