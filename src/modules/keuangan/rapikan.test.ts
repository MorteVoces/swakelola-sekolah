import type { RabItem, RabKomponen } from '../../lib/db-types'
import { dataRabContoh } from '../ahsp-rab/rab-uji'
import { anggaranPerKomponen, nilaiKontrakAkhir, type CcoNilai, type RabNilai } from './anggaran-core'
import { kaitanTransaksi, sebutBukti } from './bukti-core'
import { bukuKas, bukuPajak, type Trx } from './keuangan-core'
import { denganNomor, nomorBukuBaru, pemakaiNomor, urutkanNomor } from './kuitansi-core'
import { ditutupSampai, periksaBulan, type DataBulan } from './tutup-core'

const T = (id: string, tanggal: string, o: Partial<Trx> = {}): Trx => ({ id, tanggal, uraian: id, jenis: 'keluar', kas: 'tunai', ke_kas: null, kategori: 'bahan', nominal: 100_000, penerima: '', nomor_bukti: '', dibuat_pada: `2026-08-01T00:00:0${id.charCodeAt(0) % 10}Z`, ...o })

const rab = (ppn: number | null, overhead = 10): RabNilai => {
  const d = dataRabContoh({ lumpsum: true })
  return {
    menu: [{ id: 'm1', kategori: 'rehabilitasi' }, { id: 'm2', kategori: 'management' }],
    item: [...d.item.map((i) => (i.id === 'i1' ? { ...i, overhead_persen: overhead } : i)),
      { ...d.item[1], id: 'i3', menu_id: 'm2', urutan: 3, uraian: 'Rapat P2SP', harga_manual: 500_000 }] as unknown as RabItem[],
    komponen: d.komponen as unknown as RabKomponen[],
    pengaturan: ppn === null ? null : { ppn_aktif: true, ppn_persen: ppn },
  }
}
const cco: CcoNilai = {
  cco: [{ id: 'c1', status: 'disetujui' }, { id: 'c2', status: 'usulan' }],
  item: [
    { cco_id: 'c1', rab_item_id: 'i1', volume_semula: 12.5, volume_menjadi: 20, harga_satuan: 138_474 },
    { cco_id: 'c1', rab_item_id: null, volume_semula: 0, volume_menjadi: 1, harga_satuan: 750_000 },
    { cco_id: 'c2', rab_item_id: 'i2', volume_semula: 1, volume_menjadi: 9, harga_satuan: 1_200_000 },
  ],
}

test.each([[null, 10], [11, 10], [11, 0], [12, 7.5]])('anggaran per komponen selalu berjumlah nilai kontrak akhir (PPN %s, biaya umum %s)', (ppn, overhead) => {
  for (const c of [{ cco: [], item: [] }, cco]) {
    const r = rab(ppn, overhead)
    const baris = anggaranPerKomponen(r, c, [])
    const total = nilaiKontrakAkhir(r, c).total
    expect(baris.reduce((s, b) => s + b.anggaran, 0)).toBe(total)
    expect(total % 1000).toBe(0)
    expect(baris.find((b) => b.kunci === 'manajemen')?.anggaran).toBe(500_000)
    expect(baris.find((b) => b.kunci === 'lumpsum')?.anggaran).toBe(1_200_000) // usulan CCO belum dihitung
    expect(baris.find((b) => b.kunci === 'umum')?.anggaran ?? 0).toBeGreaterThanOrEqual(0)
    if (!overhead) expect(baris.some((b) => b.kunci === 'umum')).toBe(false)
    expect(baris.find((b) => b.kunci === 'cco')?.anggaran).toBe(c === cco ? 750_000 : undefined)
  }
})

test('realisasi: transport dan operasional masuk baris manajemen; semua pengeluaran terhitung', () => {
  const trx = [T('a', '2026-08-01'), T('b', '2026-08-01', { kategori: 'transport' }), T('c', '2026-08-01', { kategori: 'operasional' }), T('d', '2026-08-01', { kategori: 'lainnya' }), T('e', '2026-08-01', { jenis: 'masuk', kategori: 'dana_masuk' })]
  const b = anggaranPerKomponen(rab(11), { cco: [], item: [] }, trx)
  expect(b.find((x) => x.kunci === 'manajemen')?.realisasi).toBe(200_000)
  expect(b.reduce((s, x) => s + x.realisasi, 0)).toBe(400_000)
})

test('dokumen memakai nomor yang sama dengan kuitansi; nomor hitungan tidak menabrak nomor tersimpan', () => {
  const trx = [T('a', '2026-08-01'), T('b', '2026-08-02', { nomor_bukti: 'BNU 1/REVIT/VIII/2026' }), T('m', '2026-08-01', { jenis: 'masuk' })]
  expect(denganNomor(trx).map((t) => t.nomor_bukti)).toEqual(['BNU 2/REVIT/VIII/2026', 'BNU 1/REVIT/VIII/2026', ''])
  expect(nomorBukuBaru(trx, '2026-09-01')).toBe('BNU 3/REVIT/IX/2026')
  expect(pemakaiNomor(trx, 'x', ' bnu 1/revit/viii/2026')?.id).toBe('b')
  expect(pemakaiNomor(trx, 'b', 'BNU 1/REVIT/VIII/2026')).toBeUndefined()
  expect(pemakaiNomor(trx, 'x', '')).toBeUndefined()
})

test('urutkan nomor: menurut tanggal, mulai setelah bulan yang ditutup, nomor ketikan sendiri tidak disentuh', () => {
  const trx = [
    T('a', '2026-07-05', { nomor_bukti: 'BNU 3/REVIT/VII/2026' }),
    T('b', '2026-08-20', { nomor_bukti: 'BNU 4/REVIT/VIII/2026' }), T('c', '2026-08-02', { nomor_bukti: 'BNU 5/REVIT/VIII/2026' }),
    T('d', '2026-08-10'), T('e', '2026-08-03', { nomor_bukti: 'N-77' }),
  ]
  expect(urutkanNomor(trx, '2026-07-31')).toEqual([
    { id: 'c', nomor: 'BNU 4/REVIT/VIII/2026' }, { id: 'd', nomor: 'BNU 5/REVIT/VIII/2026' }, { id: 'b', nomor: 'BNU 6/REVIT/VIII/2026' },
  ])
  const beres = trx.map((t) => ({ ...t, nomor_bukti: urutkanNomor(trx, '2026-07-31').find((x) => x.id === t.id)?.nomor ?? t.nomor_bukti }))
  expect(urutkanNomor(beres, '2026-07-31')).toEqual([])
})

test('setoran pajak menampilkan NTPN di BKU dan buku pajak', () => {
  const trx = [T('a', '2026-08-01')]
  const pajak = [{ id: 'p', transaksi_id: 'a', jenis: 'pph22' as const, nominal: 1500, disetor_pada: '2026-08-05', ntpn: 'AB12' }]
  expect(bukuPajak(trx, pajak, '2026-08-01', '2026-08-31').baris[1].nomor_bukti).toBe('NTPN AB12')
  expect(bukuKas(trx, 'semua', '2026-08-01', '2026-08-31', pajak).baris[2].nomor_bukti).toBe('NTPN AB12')
})

test('daftar periksa bulan: menunjuk transaksi yang belum lengkap', () => {
  const d: DataBulan = {
    transaksi: [T('m', '2026-08-01', { jenis: 'masuk', kategori: 'dana_masuk', nominal: 500_000 }), T('a', '2026-08-02', { nomor_bukti: 'X' }), T('b', '2026-08-03', { nomor_bukti: 'x' }),
      T('u', '2026-08-04', { kategori: 'upah' }), T('v', '2026-08-05', { kategori: 'upah', nomor_bukti: 'V' }), T('z', '2026-09-01')],
    pajak: [{ id: 'p', transaksi_id: 'a', jenis: 'ppn', nominal: 1, disetor_pada: null }, { id: 'q', transaksi_id: 'b', jenis: 'ppn', nominal: 1, disetor_pada: '2026-08-09' }],
    bayarUpah: [{ transaksi_id: 'v', dari: '2026-08-01', sampai: '2026-08-05' }], transport: [{ id: 't', tanggal: '2026-08-06' }], nota: [{ transaksi_id: 'a' }],
    hariKerja: [{ tanggal: '2026-08-05' }, { tanggal: '2026-08-06' }, { tanggal: '2026-08-06' }],
  }
  const c = new Map(periksaBulan(d, '2026-08').map((x) => [x.kunci, x]))
  expect(c.get('nomor')?.transaksi).toEqual(['u'])
  expect(c.get('dobel')?.transaksi).toEqual(['a', 'b'])
  expect(c.get('nota')?.transaksi).toEqual(['b'])
  expect(c.get('upah')?.transaksi).toEqual(['u'])
  expect(c.get('hari')?.jumlah).toBe(1)
  expect(c.get('transport')?.beres).toBe(true)
  expect(c.get('transport-kas')?.jumlah).toBe(1)
  expect(c.get('pajak')?.transaksi).toEqual(['a'])
  expect(c.get('ntpn')?.transaksi).toEqual(['b'])
  expect(c.get('saldo')?.beres).toBe(true)
  expect(ditutupSampai([{ bulan: '2026-07-01' }, { bulan: '2026-08-01' }])).toBe('2026-08-31')
  expect(ditutupSampai([])).toBeNull()
})

test('bukti di LPJ hanya menyebut lampiran yang ada', () => {
  const k = kaitanTransaksi({ bayarUpah: [{ transaksi_id: 'u' }], transport: [{ transaksi_id: null }], nota: [{ transaksi_id: 'a' }] })
  expect(sebutBukti({ id: 'a', nominal: 60_000_000 }, k)).toBe('Kuitansi, nota, SPK')
  expect(sebutBukti({ id: 'u', nominal: 60_000 }, k)).toBe('Kuitansi, daftar upah')
  expect(sebutBukti({ id: 'x', nominal: 60_000 }, k)).toBe('Kuitansi')
})
