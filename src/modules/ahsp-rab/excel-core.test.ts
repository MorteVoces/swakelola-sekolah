import { KOLOM_TEMPLATE, parseAhsp, parseRab, parseSumberDaya } from './excel-core'
import { parseDes } from './desimal'

/** Judul kolom template harga dasar dan analisa versi lama: tetap harus terbaca. */
const SD = ['Kode', 'Uraian', 'Jenis', 'Satuan', 'Harga']
const AH = ['Kode AHSP', 'Uraian', 'Satuan', 'Kode Sumber Daya', 'Koefisien']
const RB = [...KOLOM_TEMPLATE.RAB]
/** Template RAB versi lama: tetap harus terbaca. */
const RB_LAMA = ['Kategori', 'Menu', 'Jumlah Menu', 'Satuan Menu', 'Kode AHSP', 'Uraian', 'Satuan', 'Volume', 'Harga Lumpsum']

test('judul kolom template', () => {
  expect(KOLOM_TEMPLATE.SUMBER_DAYA).toEqual(['Kode', 'Uraian', 'Jenis', 'Kategori', 'Satuan', 'Harga Dasar (Rp)', 'TKDN (%)'])
  expect(KOLOM_TEMPLATE.AHSP).toEqual(['Kode Analisa', 'Uraian', 'Satuan', 'Kode Harga Dasar', 'Koefisien', 'O&P (%)'])
  expect(RB).toEqual(['Kategori', 'Bangunan', 'Jumlah Bangunan', 'Satuan Bangunan', 'Judul', 'Sub Judul', 'Kode Analisa', 'Uraian Pekerjaan', 'Satuan', 'Volume', 'Harga Satuan (Rp)'])
})

test('parseSumberDaya: harga teks gaya Indonesia dan angka, jenis sinonim, baris kosong dilewati', () => {
  const r = parseSumberDaya([
    SD,
    ['M.01', 'Semen', 'Material', 'kg', '1.300'],
    [],
    [null, '', null, null, null],
    ['L.01', 'Pekerja', 'Tenaga Kerja', 'OH', 105000],
    ['E.01', 'Molen', 'peralatan', 'jam', '75.000,6'],
  ])
  expect(r.galat).toEqual([])
  expect(r.data).toEqual([
    { kode: 'M.01', nama: 'Semen', jenis: 'bahan', satuan: 'kg', harga: 1300n },
    { kode: 'L.01', nama: 'Pekerja', jenis: 'upah', satuan: 'OH', harga: 105000n },
    { kode: 'E.01', nama: 'Molen', jenis: 'alat', satuan: 'jam', harga: 75001n },
  ])
})

test('parseSumberDaya: galat per baris', () => {
  const r = parseSumberDaya([SD, ['M.01', 'Semen', 'besi', 'kg', 'mahal'], ['', 'Tanpa kode', 'bahan', 'kg', 1], ['M.01', 'Dobel', 'bahan', 'kg', 1]])
  expect(r.galat).toEqual([
    { baris: 2, pesan: "Jenis 'besi' tidak dikenal (Upah, Material, Alat)" },
    { baris: 2, pesan: "Harga 'mahal' tidak terbaca" },
    { baris: 3, pesan: 'Kode wajib diisi' },
    { baris: 4, pesan: 'Kode M.01 ganda' },
  ])
})

test('judul kolom dikenali tanpa beda huruf besar dan spasi; kolom hilang = satu galat', () => {
  expect(parseSumberDaya([[' kode ', 'URAIAN', 'jenis', 'Satuan', 'harga'], ['A', 'B', 'bahan', 'kg', 1]]).galat).toEqual([])
  expect(parseRab([RB_LAMA.filter((k) => k !== 'Volume')], new Set()).galat).toEqual([{ baris: 1, pesan: "Kolom 'Volume' tidak ditemukan" }])
})

test('parseAhsp: mengelompokkan baris per kode walau berselang-seling', () => {
  const r = parseAhsp(
    [AH, ['A.1', 'Pasangan bata', 'm2', 'M.01', '11,5'], ['A.2', 'Plester', 'm2', 'M.01', 0.25], ['A.1', '', '', 'L.01', '0,3']],
    new Set(['M.01', 'L.01']),
  )
  expect(r.galat).toEqual([])
  expect(r.data).toEqual([
    { kode: 'A.1', uraian: 'Pasangan bata', satuan: 'm2', komponen: [{ kode_sumber_daya: 'M.01', koefisien: parseDes('11,5') }, { kode_sumber_daya: 'L.01', koefisien: parseDes('0,3') }] },
    { kode: 'A.2', uraian: 'Plester', satuan: 'm2', komponen: [{ kode_sumber_daya: 'M.01', koefisien: parseDes('0,25') }] },
  ])
})

test('parseAhsp: O&P (%) opsional, dibaca dari baris pertama analisa, maksimal 10', () => {
  const kepala = [...AH, 'O&P (%)']
  const r = parseAhsp([kepala, ['A.1', 'X', 'm2', 'M.01', 1, '7,5'], ['A.1', '', '', 'L.01', 1, ''], ['A.2', 'Y', 'm2', 'M.01', 1, 0], ['A.3', 'Z', 'm2', 'M.01', 1, '']], new Set(['M.01', 'L.01']))
  expect(r.galat).toEqual([])
  expect(r.data.map((a) => a.overhead_persen)).toEqual([7.5, 0, undefined])
  expect(parseAhsp([kepala, ['A.1', 'X', 'm2', 'M.01', 1, 15]], new Set(['M.01'])).galat).toEqual([{ baris: 2, pesan: "O&P '15' harus angka 0 sampai 10" }])
})

test('parseAhsp: kode sumber daya tak dikenal, koefisien salah, komponen ganda', () => {
  const r = parseAhsp(
    [AH, ['A.1', 'X', 'm2', 'M.01', '0'], ['A.1', '', '', 'X.99', '1'], ['A.1', '', '', 'L.01', '1'], ['A.1', '', '', 'L.01', '2']],
    new Set(['M.01', 'L.01']),
  )
  expect(r.galat).toEqual([
    { baris: 2, pesan: "Koefisien '0' harus angka lebih dari 0" },
    { baris: 3, pesan: 'Kode harga dasar X.99 tidak ada di web' },
    { baris: 5, pesan: 'Kode harga dasar L.01 ganda di analisa A.1' },
  ])
})

test('parseRab template lama (Kode AHSP, Uraian, Harga Lumpsum): menu dan item, kategori sinonim, harga satuan', () => {
  const r = parseRab(
    [
      RB_LAMA,
      ['Persiapan', 'Pekerjaan persiapan', 1, 'LS', '', 'Papan informasi', 'set', 1, '1.200.000'],
      ['Rehab', 'Ruang Kelas', 2, 'Ruang', 'A.1', 'Pasangan bata', 'm2', '12,5', ''],
      ['Rehab', 'Ruang Kelas', 2, 'Ruang', 'A.2', 'Plester', 'm2', 25, null],
      ['bangun baru', 'Toilet', 1, 'Unit', 'A.1', 'Pasangan bata', 'm2', 8, null],
    ],
    new Set(['A.1', 'A.2']),
  )
  expect(r.galat).toEqual([])
  expect(r.data.menu).toEqual([
    { kategori: 'persiapan', nama: 'Pekerjaan persiapan', jumlah: 1, satuan: 'LS' },
    { kategori: 'rehabilitasi', nama: 'Ruang Kelas', jumlah: 2, satuan: 'Ruang' },
    { kategori: 'bangun_baru', nama: 'Toilet', jumlah: 1, satuan: 'Unit' },
  ])
  expect(r.data.item.map((i) => [i.menuIndex, i.kode_ahsp, i.harga_manual])).toEqual([
    [0, null, 1200000n], [1, 'A.1', null], [1, 'A.2', null], [2, 'A.1', null],
  ])
  expect(r.data.item[1].volume).toBe(parseDes('12,5'))
})

test('parseRab: tanpa kode dan harga diterima (harga 0, analisa dipilih di web)', () => {
  const r = parseRab([RB_LAMA, ['Rehab', 'Kelas', 1, 'Ruang', '', 'Z', 'ls', 1, '']], new Set())
  expect(r).toMatchObject({ galat: [], data: { item: [{ kode_ahsp: null, harga_manual: 0n }] } })
})

test('parseRab: galat AHSP dan lumpsum', () => {
  const r = parseRab(
    [RB_LAMA, ['Rehab', 'Kelas', 1, 'Ruang', 'A.1', 'X', 'm2', 1, 5000], ['Rehab', 'Kelas', 1, 'Ruang', 'Z.9', 'Y', 'm2', 1, ''], ['Rehab', 'Kelas', 1, 'Ruang', '', 'Z', 'ls', 1, ''], ['Atap', 'Kelas', 1, 'Ruang', 'A.1', 'X', 'm2', '1,2,3', '']],
    new Set(['A.1']),
  )
  expect(r.galat).toEqual([
    { baris: 2, pesan: 'Isi Kode Analisa atau Harga Satuan, tidak keduanya' },
    { baris: 3, pesan: 'Kode analisa Z.9 tidak ada di web' },
    { baris: 5, pesan: "Kategori 'Atap' tidak dikenal (Rehabilitasi, Bangunan baru, Sanitasi, Management, Mebeler)" },
    { baris: 5, pesan: "Volume '1,2,3' tidak terbaca" },
  ])
})

test('parseRab: Jumlah/Satuan Menu berbeda untuk menu yang sama jadi galat per baris', () => {
  const r = parseRab(
    [RB_LAMA, ['Rehab', 'Kelas', 2, 'Ruang', '', 'Papan', 'ls', 1, 1000], ['Rehab', 'Kelas', 3, 'Ruang', '', 'Bowplank', 'ls', 1, 1000], ['Rehab', 'Kelas', 2, 'Unit', '', 'Pagar', 'ls', 1, 1000]],
    new Set(),
  )
  expect(r.galat).toEqual([
    { baris: 3, pesan: 'Jumlah/Satuan Bangunan berbeda dengan baris sebelumnya untuk bangunan ini' },
    { baris: 4, pesan: 'Jumlah/Satuan Bangunan berbeda dengan baris sebelumnya untuk bangunan ini' },
  ])
})

test('parseRab template baru: Judul dan Sub Judul jadi jenjang RAB (Judul › Sub judul); kolom bisa berurutan bebas', () => {
  const r = parseRab(
    [
      RB,
      ['Rehabilitasi', 'Ruang Kelas 1', 1, 'Ruang', 'Pekerjaan beton', 'Sloof', 'A.1', 'Beton sloof 15/20', 'm3', '0,8', ''],
      ['Rehabilitasi', 'Ruang Kelas 1', 1, 'Ruang', 'Pekerjaan beton', '', '', 'Uji beton', 'ls', 1, 500000],
      ['Rehabilitasi', 'Ruang Kelas 1', 1, 'Ruang', '', '', '', 'Papan nama', 'bh', 1, 300000],
    ],
    new Set(['A.1']),
  )
  expect(r.galat).toEqual([])
  expect(r.data.item.map((i) => [i.uraian, i.kelompok])).toEqual([
    ['Beton sloof 15/20', 'Pekerjaan beton › Sloof'], ['Uji beton', 'Pekerjaan beton'], ['Papan nama', ''],
  ])
  const acak = [RB[7], RB[0], RB[1], RB[2], RB[3], RB[9], RB[8], RB[10], RB[6]]
  const r2 = parseRab([acak, ['Papan', 'Persiapan', 'Umum', 1, 'Ls', 1, 'bh', 250000, '']], new Set())
  expect(r2.galat).toEqual([])
  expect(r2.data.item[0]).toMatchObject({ uraian: 'Papan', satuan: 'bh', harga_manual: 250000n, kelompok: '' })
})

test('parseRab: Sub Judul tanpa Judul jadi galat', () => {
  const r = parseRab([RB, ['Rehabilitasi', 'Kelas', 1, 'Ruang', '', 'Sloof', '', 'X', 'ls', 1, 1000]], new Set())
  expect(r.galat).toEqual([{ baris: 2, pesan: 'Sub Judul diisi tapi Judul kosong' }])
})

test('parseRab: kategori Sanitasi, Management, Mebeler dikenali; kepala kolom lama (Ruang) tetap terbaca', () => {
  const lama = RB.map((k) => k.replace('Bangunan', 'Ruang'))
  const baris = (kategori: string, nama: string) => [kategori, nama, 1, 'Ls', '', '', '', 'X', 'ls', 1, 1000]
  const r = parseRab([lama, baris('Sanitasi', 'Toilet'), baris('management', 'Biaya'), baris('Mebeler', 'Kursi'), baris('Perabot', 'Meja'), baris('Bangunan baru', 'Kelas')], new Set())
  expect(r.galat).toEqual([])
  expect(r.data.menu.map((m) => m.kategori)).toEqual(['sanitasi', 'management', 'perabot', 'perabot', 'bangun_baru'])
})

test('parseSumberDaya: TKDN boleh kosong, koma atau persen terbaca, di luar 0 sampai 100 jadi galat', () => {
  const kepala = [...SD, 'TKDN (%)']
  const r = parseSumberDaya([kepala, ['M.01', 'Semen', 'bahan', 'kg', 1300, '85,5'], ['M.02', 'Pasir', 'bahan', 'm3', 1300, ''], ['M.03', 'Batu', 'bahan', 'm3', 1300, 0]])
  expect(r.galat).toEqual([])
  expect(r.data.map((d) => d.tkdn_persen)).toEqual(['85.5', undefined, '0'])
  const s = parseSumberDaya([kepala, ['M.01', 'Semen', 'bahan', 'kg', 1300, 120]])
  expect(s.galat).toEqual([{ baris: 2, pesan: expect.stringContaining('TKDN') }])
})

test('parseSumberDaya: Uraian dan Satuan wajib', () => {
  const r = parseSumberDaya([SD, ['M.01', '', 'bahan', 'kg', 1000], ['M.02', 'Pasir', 'bahan', '', 1000]])
  expect(r.galat).toEqual([
    { baris: 2, pesan: 'Uraian wajib diisi' },
    { baris: 3, pesan: 'Satuan wajib diisi' },
  ])
})

test('angka raksasa jadi galat per baris, tidak menggagalkan seluruh file', () => {
  const r = parseSumberDaya([SD, ['M.01', 'Semen', 'bahan', 'kg', 1e21], ['M.02', 'Pasir', 'bahan', 'm3', 270000]])
  expect(r.galat).toEqual([{ baris: 2, pesan: "Harga '1e+21' tidak terbaca" }])
  expect(r.data).toHaveLength(1)
})
