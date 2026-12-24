import { bukuBank, bukuKas, bukuPajak, jenisBukti, kekuranganSaldo, rekapLpj, rekapUpah, saldoMaterial, saringTrx, SARINGAN_KOSONG, sisaPlafon, type Trx } from './keuangan-core'

const t = (o: Partial<Trx>): Trx => ({ id: 'x', tanggal: '2026-08-01', uraian: '', jenis: 'keluar', kas: 'tunai', ke_kas: null, kategori: 'bahan', nominal: 0, penerima: '', nomor_bukti: '', ...o })

test('jenis bukti dari nominal: ≤10 juta nota, sampai 50 juta kwitansi, di atas itu SPK', () => {
  expect(jenisBukti(10_000_000)).toBe('nota')
  expect(jenisBukti(10_000_001)).toBe('kwitansi')
  expect(jenisBukti(50_000_000)).toBe('kwitansi')
  expect(jenisBukti(50_000_001)).toBe('spk')
})

const TRX: Trx[] = [
  t({ id: 'a', tanggal: '2026-08-01', uraian: 'Dana tahap 1', jenis: 'masuk', kas: 'bank', kategori: 'dana_masuk', nominal: 210_000_000 }),
  t({ id: 'b', tanggal: '2026-08-02', uraian: 'Tarik tunai', jenis: 'pindah', kas: 'bank', ke_kas: 'tunai', kategori: 'pindah_buku', nominal: 20_000_000 }),
  t({ id: 'c', tanggal: '2026-08-03', uraian: 'Semen', jenis: 'keluar', kas: 'tunai', nominal: 2_600_000 }),
  t({ id: 'd', tanggal: '2026-09-01', uraian: 'Besi', jenis: 'keluar', kas: 'bank', nominal: 15_000_000 }),
]

test('BKU: pindah buku tidak mengubah saldo gabungan; saldo berjalan', () => {
  const b = bukuKas(TRX, 'semua', '2026-08-01', '2026-08-31')
  expect(b.saldoAwal).toBe(0)
  expect(b.baris.map((x) => x.saldo)).toEqual([210_000_000, 210_000_000, 207_400_000])
  expect(b.saldoAkhir).toBe(207_400_000)
})

test('buku kas tunai dan bank memisahkan pindah buku jadi masuk dan keluar', () => {
  expect(bukuKas(TRX, 'tunai', '2026-08-01', '2026-08-31').baris.map((x) => [x.debet, x.kredit])).toEqual([[20_000_000, 0], [0, 2_600_000]])
  expect(bukuKas(TRX, 'bank', '2026-08-01', '2026-08-31').saldoAkhir).toBe(190_000_000)
})

test('saldo awal bulan berikutnya = saldo akhir bulan sebelumnya', () => {
  const sep = bukuKas(TRX, 'bank', '2026-09-01', '2026-09-30')
  expect(sep.saldoAwal).toBe(190_000_000)
  expect(sep.saldoAkhir).toBe(175_000_000)
})

test('buku pajak: dipungut masuk debet, disetor masuk kredit, sisa belum disetor', () => {
  const b = bukuPajak(TRX, [
    { id: 'p1', transaksi_id: 'c', jenis: 'pph22', nominal: 39_000, disetor_pada: '2026-08-10' },
    { id: 'p2', transaksi_id: 'd', jenis: 'ppn', nominal: 1_486_486, disetor_pada: null },
  ], '2026-08-01', '2026-09-30')
  expect(b.baris.map((x) => [x.tanggal, x.debet, x.kredit])).toEqual([
    ['2026-08-03', 39_000, 0], ['2026-08-10', 0, 39_000], ['2026-09-01', 1_486_486, 0],
  ])
  expect(b.belumDisetor).toBe(1_486_486)
})

test('rekap upah: hari × upah harian per pekerja dan HOK per jenis', () => {
  const r = rekapUpah(
    [{ id: 'w1', nama: 'Udin', jenis: 'tukang', upah_harian: 145_000 }, { id: 'w2', nama: 'Asep', jenis: 'pekerja', upah_harian: 100_000 }],
    [{ pekerja_id: 'w1', tanggal: '2026-08-03', hari: 1 }, { pekerja_id: 'w1', tanggal: '2026-08-04', hari: 0.5 }, { pekerja_id: 'w2', tanggal: '2026-08-03', hari: 1 }, { pekerja_id: 'w2', tanggal: '2026-08-20', hari: 1 }],
    '2026-08-01', '2026-08-15',
  )
  expect(r.baris.map((x) => [x.nama, x.hari, x.upah])).toEqual([['Udin', 1.5, 217_500], ['Asep', 1, 100_000]])
  expect(r.hok).toEqual({ pekerja: 1, tukang: 1.5, kepala_tukang: 0, mandor: 0 })
  expect(r.total).toBe(317_500)
})

test('saldo material per nama dan satuan', () => {
  expect(saldoMaterial([
    { nama: 'Semen', satuan: 'zak', jenis: 'masuk', volume: 40 }, { nama: 'semen ', satuan: 'zak', jenis: 'keluar', volume: 15 },
    { nama: 'Pasir', satuan: 'm3', jenis: 'masuk', volume: 3 },
  ])).toEqual([{ nama: 'Pasir', satuan: 'm3', masuk: 3, keluar: 0, saldo: 3 }, { nama: 'Semen', satuan: 'zak', masuk: 40, keluar: 15, saldo: 25 }])
})

test('sisa plafon pelaksana', () => {
  expect(sisaPlafon({ id: 'p', plafon: 100 }, [{ pelaksana_id: 'p', nominal: 30 }, { pelaksana_id: 'q', nominal: 5 }])).toEqual({ terpakai: 30, sisa: 70, persen: 30 })
})

test('I9: BKU dan buku kas mencatat pajak diterima (dipungut) dan disetor di kas transaksinya', () => {
  const pajak = [{ id: 'p1', transaksi_id: 'c', jenis: 'pph22' as const, nominal: 39_000, disetor_pada: '2026-08-10' }]
  const tunai = bukuKas(TRX, 'tunai', '2026-08-01', '2026-08-31', pajak)
  expect(tunai.baris.map((x) => [x.tanggal, x.debet, x.kredit])).toEqual([
    ['2026-08-02', 20_000_000, 0], ['2026-08-03', 0, 2_600_000], ['2026-08-03', 39_000, 0], ['2026-08-10', 0, 39_000],
  ])
  expect(tunai.saldoAkhir).toBe(17_400_000)
  const bku = bukuKas(TRX, 'semua', '2026-08-01', '2026-08-09', pajak)
  expect(bku.saldoAkhir).toBe(207_439_000)
})

test('rekap LPJ: dana masuk, pengeluaran per kategori, posisi saldo bank & tunai, pajak, dan rekap per bulan', () => {
  const pajak = [
    { id: 'p1', transaksi_id: 'd', jenis: 'pph22' as const, nominal: 225_000, disetor_pada: '2026-09-05' },
    { id: 'p2', transaksi_id: 'c', jenis: 'ppn' as const, nominal: 100_000, disetor_pada: null },
  ]
  const r = rekapLpj(TRX, pajak, '2026-09-30')
  expect(r.masuk).toBe(210_000_000)
  expect(r.keluar).toBe(17_600_000)
  expect(r.perKategori).toEqual([{ kategori: 'bahan', nominal: 17_600_000 }])
  // bank 210 − 20 − 15 = 175 jt; tunai 20 − 2,6 + pajak ditahan 0,1 = 17,5 jt; PPh 22 disetor (netral)
  expect(r.saldoBank).toBe(175_000_000)
  expect(r.saldoTunai).toBe(17_500_000)
  expect(r.saldoBku).toBe(192_500_000)
  // sisa dana bantuan = saldo buku dikurangi pajak titipan yang belum disetor
  expect(r.sisaDana).toBe(192_400_000)
  expect(r.pajak).toEqual({ dipungut: 325_000, disetor: 225_000, belum: 100_000 })
  expect(r.perBulan).toEqual([
    { bulan: '2026-08', masuk: 210_100_000, keluar: 2_600_000, saldo: 207_500_000 },
    { bulan: '2026-09', masuk: 225_000, keluar: 15_225_000, saldo: 192_500_000 },
  ])
})

test('buku bank format klien: hanya mutasi rekening, tanpa baris diterima/disetor pajak', () => {
  const pajak = [{ id: 'pj', transaksi_id: 'd', jenis: 'pph22' as const, nominal: 225_000, disetor_pada: '2026-09-02' }]
  const kas = bukuKas(TRX, 'bank', '2026-09-01', '2026-09-30', pajak)
  expect(kas.baris.some((b) => /PPh/.test(b.uraian))).toBe(true)
  const bank = bukuBank(TRX, '2026-09-01', '2026-09-30')
  expect(bank.baris.map((b) => b.uraian)).toEqual(['Besi'])
  expect(bank.saldoAwal).toBe(190_000_000)
  expect(bank.saldoAkhir).toBe(175_000_000)
})

describe('kekuranganSaldo', () => {
  const t = (id: string, tanggal: string, jenis: Trx['jenis'], nominal: number, x: Partial<Trx> = {}): Trx =>
    ({ id, tanggal, uraian: id, jenis, kas: 'bank', ke_kas: null, kategori: 'lainnya', nominal, penerima: '', nomor_bukti: '', ...x })
  const isi = [t('m1', '2026-08-01', 'masuk', 100), t('k1', '2026-08-10', 'keluar', 60), t('m2', '2026-08-20', 'masuk', 500)]
  test('cukup, kurang, dan tanggal mundur yang membuat hari sesudahnya minus', () => {
    expect(kekuranganSaldo(isi, [], t('b', '2026-08-25', 'keluar', 540))).toBe(0)
    expect(kekuranganSaldo(isi, [], t('b', '2026-08-25', 'keluar', 541))).toBe(1)
    expect(kekuranganSaldo(isi, [], t('b', '2026-08-05', 'keluar', 50))).toBe(10)
    expect(kekuranganSaldo(isi, [], t('b', '2026-08-05', 'keluar', 5, { kas: 'tunai' }))).toBe(5)
    expect(kekuranganSaldo(isi, [], t('b', '2026-08-05', 'masuk', 5))).toBe(0)
  })
  test('mengubah transaksi tidak menghitung nominal lamanya; pajak dipungut menambah saldo sampai disetor', () => {
    expect(kekuranganSaldo(isi, [], t('k1', '2026-08-10', 'keluar', 100))).toBe(0)
    expect(kekuranganSaldo(isi, [], t('k1', '2026-08-10', 'keluar', 105), [{ jenis: 'pph22', nominal: 5, disetor_pada: null }])).toBe(0)
    expect(kekuranganSaldo(isi, [], t('p', '2026-08-12', 'pindah', 41, { ke_kas: 'tunai' }))).toBe(1)
  })
})

test('saringTrx: kata di uraian/toko/nomor, nominal, bulan, kategori, dan kas (termasuk tujuan pindah buku)', () => {
  const b = { uraian: 'Semen 40 zak', penerima: 'TB Maju', nomor_bukti: 'BNU 1', kategori: 'bahan' as const, kas: 'bank' as const, ke_kas: null, tanggal: '2026-08-03', nominal: 2_600_000 }
  const c = { ...b, uraian: 'Tarik tunai', penerima: '', kategori: 'pindah_buku' as const, ke_kas: 'tunai' as const, tanggal: '2026-09-01', nominal: 500_000 }
  const n = (s: Partial<typeof SARINGAN_KOSONG>) => saringTrx([b, c], { ...SARINGAN_KOSONG, ...s }).length
  expect([n({}), n({ cari: 'maju' }), n({ cari: '2.600.000' }), n({ bulan: '2026-09' }), n({ kategori: 'bahan' }), n({ kas: 'tunai' }), n({ kas: 'bank' })]).toEqual([2, 1, 1, 1, 1, 1, 2])
})
