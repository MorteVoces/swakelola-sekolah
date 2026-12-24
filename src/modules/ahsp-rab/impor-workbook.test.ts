// Impor workbook RAB tim (contoh: RAB - RUANGAN - PAUD KENANGA.xlsx). Baris uji disalin dari posisi kolom file aslinya.
import { bacaWorkbookTim, keImporRab, type SheetMentah } from './impor-workbook'
import { ANALISA, b, BAHAN, MEBEL, REHAB, SEMUA } from './impor-workbook-uji'
import { parseDes } from './desimal'

test('bukan workbook tim (tanpa sheet Analisa Harga dan Bahan) = null', () => {
  expect(bacaWorkbookTim([REHAB])).toBeNull()
})

test('Bahan: upah, alat, material per kategori; kode upah ikut analisa; nama berspesifikasi digabung', () => {
  const h = bacaWorkbookTim(SEMUA)!
  const sd = new Map(h.sumberDaya.map((s) => [s.nama, s]))
  expect(sd.get('Pekerja')).toMatchObject({ kode: 'L.01', jenis: 'upah', satuan: 'OH', harga: 160000n })
  expect(sd.get('Mandor')).toMatchObject({ kode: 'L.04', harga: 0n })
  expect(sd.get('Tukang')).toMatchObject({ kode: 'L.05', jenis: 'upah' })
  expect(sd.get('Stamper')).toMatchObject({ kode: 'E.01', jenis: 'alat', satuan: 'Hari', harga: 108000n })
  expect(sd.get('Pasir Urug')).toMatchObject({ kode: 'M.001', jenis: 'bahan', satuan: 'm3', harga: 440000n, kategori: 'Agregat kasar, bahan perekat & bahan jadinya' })
  expect(sd.get('Semen PC 50 kg')).toMatchObject({ kode: 'M.003', satuan: 'zak', kategori: 'Material semen' })
  expect(sd.has('Aplus Plamir Skim Coat')).toBe(false)
})

test('Analisa Harga: blok per AHSP, satuan dari "1 M3", O&P 0,1 = 10%, komponen ganda dijumlah, koefisien 0 dibuang', () => {
  const h = bacaWorkbookTim(SEMUA)!
  const pasir = h.ahsp.find((a) => a.kode === 'A.2.3.1.11')!
  expect(pasir).toMatchObject({ uraian: 'Urugan Pasir', satuan: 'M3', overhead_persen: 0 })
  expect(pasir.komponen).toEqual([
    { kode_sumber_daya: 'L.01', koefisien: parseDes('0.3') }, { kode_sumber_daya: 'L.04', koefisien: parseDes('0.01') },
    { kode_sumber_daya: 'M.001', koefisien: parseDes('1.2') },
  ])
  const padat = h.ahsp.find((a) => a.kode === 'A.2.3.1.10.Hit')!
  expect(padat.overhead_persen).toBe(10)
  expect(padat.komponen).toEqual([
    { kode_sumber_daya: 'L.01', koefisien: parseDes('0.1') }, { kode_sumber_daya: 'L.04', koefisien: parseDes('0.05') },
    { kode_sumber_daya: 'E.01', koefisien: parseDes('0.486') },
  ])
  expect(h.ahsp.some((a) => a.kode === 'X.9')).toBe(false)
  expect(h.peringatan.some((p) => p.includes('X.9'))).toBe(true)
})

test('sheet RAB: hanya yang punya kepala Kode–Volume–Jumlah harga dan harga; yang dirujuk RECAP dicentang', () => {
  const h = bacaWorkbookTim(SEMUA)!
  expect(h.sheetRab.map((s) => s.sheet)).toEqual(['REHAB KELAS (1)', 'MEBELER KELAS'])
  const [rehab, mebel] = h.sheetRab
  expect(rehab).toMatchObject({ judul: 'REHABILITAS RUANG KELAS 3 RUANG', dirujukRekap: true, total: 3558822n,
    menu: { kategori: 'rehabilitasi', nama: 'Ruang Kelas', jumlah: 3, satuan: 'Ruang' } })
  expect(mebel).toMatchObject({ dirujukRekap: false, menu: { kategori: 'perabot', nama: 'Mebeler Ruang Kelas', jumlah: 1 } })
  expect(h.info).toEqual({ namaSekolah: 'KB KENANGA', daerah: 'Kabupaten Bogor', tahun: 2026 })
})

test('item RAB: kelompok romawi, sub judul jadi jenjang sendiri; kode analisa dipakai bila satuan & harga cocok, selain itu harga langsung', () => {
  const h = bacaWorkbookTim(SEMUA)!
  const it = h.sheetRab[0].item
  expect(it.map((x) => [x.kelompok, x.uraian, x.kode_ahsp, x.harga_manual])).toEqual([
    ['Pekerjaan persiapan', 'Biaya Pembuatan Papan Proyek', null, 450000n],
    ['Pekerjaan persiapan', 'Pengukuran & Pemasangan Bouwplank', null, 1500000n],
    ['Pekerjaan persiapan', 'Biaya K3', null, 1500000n],
    ['Pekerjaan beton › Pondasi Batu Kali', 'Urugan Pasir', 'A.2.3.1.11', null],
    ['Pekerjaan beton › Pondasi Batu Kali', 'Perataan & Pemadatan Tanah dengan Stemper', null, 99999n],
  ])
  expect(it[3]).toMatchObject({ satuan: 'M3', volume: parseDes(1.057) })
  // jumlah di Excel 0 (sengaja dinolkan perencana): baris tetap ada dengan volume 0 supaya total sama
  expect(it[2].volume).toBe(0n)
  expect(h.peringatan.some((p) => p.includes('Biaya K3') && p.includes('volume 0'))).toBe(true)
  expect(h.peringatan.some((p) => p.includes('Perataan & Pemadatan Tanah dengan Stemper') && p.includes('99.999') && p.includes('75.337'))).toBe(true)
})

test('keImporRab: sheet terpilih menjadi menu berurutan', () => {
  const h = bacaWorkbookTim(SEMUA)!
  const d = keImporRab(h, ['MEBELER KELAS', 'REHAB KELAS (1)'])
  expect(d.menu.map((m) => m.nama)).toEqual(['Ruang Kelas', 'Mebeler Ruang Kelas'])
  expect(d.item.filter((i) => i.menuIndex === 1).map((i) => i.uraian)).toEqual(['Kursi Siswa'])
  expect(d.item).toHaveLength(6)
})

test('total hasil impor dibandingkan JUMLAH TOTAL di Excel; selisih besar diperingatkan', () => {
  const h = bacaWorkbookTim(SEMUA)!
  // REHAB: 450.000 + 1.500.000 + 0 + round(1,057 × 576.000) + 999.990 = 3.558.822 → sama
  expect(h.peringatan.some((p) => p.includes('REHAB KELAS (1)') && p.includes('JUMLAH TOTAL'))).toBe(false)
  const salah: SheetMentah = { ...MEBEL, rows: MEBEL.rows.map((r) => (r[1] === 'JUMLAH TOTAL' ? b([1, 'JUMLAH TOTAL'], [16, 7660500]) : r)) }
  const h2 = bacaWorkbookTim([salah, ANALISA, BAHAN])!
  expect(h2.peringatan.some((p) => p.includes('MEBELER KELAS') && p.includes('15.321.000') && p.includes('7.660.500'))).toBe(true)
})

test('sheet tersembunyi tetap terdaftar dengan penanda, tanpa catatan harga', () => {
  const h = bacaWorkbookTim(SEMUA.map((s) => (s.nama === REHAB.nama ? { ...s, tersembunyi: true } : s)))!
  expect(h.sheetRab.find((s) => s.sheet === REHAB.nama)).toMatchObject({ tersembunyi: true })
  expect(h.peringatan.some((p) => p.includes('Perataan & Pemadatan Tanah dengan Stemper'))).toBe(false)
})

test('TKDN: dari sheet Bahan, dan dari analisa untuk upah yang tidak punya kolomnya; nol di analisa dianggap belum diisi', () => {
  const rows = ANALISA.rows.map((r) => {
    if (r[1] === 'NO') { const x = [...r]; x[14] = 'NILAI TKDN'; return x }
    if (r[2] === 'Pekerja') { const x = [...r]; x[14] = 1; return x }
    if (r[2] === 'Stamper') { const x = [...r]; x[14] = 0; return x }
    return r
  })
  const sd = new Map(bacaWorkbookTim([REHAB, { ...ANALISA, rows }, BAHAN])!.sumberDaya.map((s) => [s.nama, s.tkdn_persen]))
  expect(sd.get('Mandor')).toBe('100')
  expect(sd.get('Pekerja')).toBe('100')
  expect(sd.get('Stamper')).toBeUndefined()
})

test('komponen yang mirip tidak tercampur: pipa 1" dan 1/2", nama kosong, dan aksesoris persen per analisa', () => {
  const blok = (nama: string, kode: string, isi: unknown[][]) => [
    b([1, 'Jenis Pekerjaan'], [8, ':'], [9, nama]), b([1, 'Satuan'], [8, ':'], [9, '1 M1']), b([1, 'Kode'], [8, ':'], [9, kode]), b([1, 'B'], [2, 'BAHAN']), ...isi, b([1, 'D'])]
  const bahan = b([0, 90], [1, 'Pipa PVC 1/2"'], [2, 'RUCIKA'], [3, 'm1'], [4, 10100])
  const h = bacaWorkbookTim([REHAB, { ...BAHAN, rows: [...BAHAN.rows, bahan] }, { ...ANALISA, rows: [
    ...ANALISA.rows,
    ...blok('Pipa 1 inci', 'P.1', [b([2, 'Pipa PVC 1"'], [10, 'm1'], [11, 1], [12, 17900]), b([2, 'Aksesoris 10%'], [10, '%'], [11, 0.1], [12, 17900])]),
    ...blok('Pipa 1/2 inci', 'P.2', [b([2, 'Pipa PVC 1/2"'], [10, 'm1'], [11, 1], [12, 10100]), b([2, 'Aksesoris 10%'], [10, '%'], [11, 0.1], [12, 10100])]),
    ...blok('Bak', 'P.3', [b([2, '-'], [9, 'A.2.3.1.11'], [10, 'M3'], [11, 1], [12, 576000])]),
  ] }])!
  const harga = new Map(h.sumberDaya.map((s) => [s.nama, Number(s.harga)]))
  expect(harga.get('Pipa PVC 1"')).toBe(17900)
  expect(harga.get('Pipa PVC 1/2" RUCIKA')).toBe(10100)
  expect(harga.get('Aksesoris 10% - Pipa 1 inci')).toBe(17900)
  expect(harga.get('Aksesoris 10% - Pipa 1/2 inci')).toBe(10100)
  expect(harga.get('Urugan Pasir')).toBe(576000)
})
