// @vitest-environment node
// Temuan review akhir tahap A–D (13 Des 2026).
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, admin: string, pengawas: string, tl: string, p: string, item: string
const one = async <T>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'admin'), ($1, $3, 'pengawas')`, [p, admin, pengawas])
  const m = (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Kelas') returning id`, [p]))).id
  item = (await one<{ id: string }>(db.admin(`insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 1, 'Bata', 'm2', 100, 1000) returning id`, [p, m]))).id
}, 30_000)

test('C1: riwayat plafon & pengeluaran aktual tidak terbaca pengawas', async () => {
  const pl = (await one<{ id: string }>(db.sebagai(admin, `insert into pelaksana (proyek_id, nama, plafon) values ($1, 'Joko', 250000000) returning id`, [p]))).id
  await db.sebagai(admin, `update pelaksana set plafon = 260000000 where id = $1`, [pl])
  expect(await db.sebagai(pengawas, `select tabel from riwayat where tabel in ('pelaksana', 'pengeluaran_aktual')`)).toEqual([])
  expect((await db.sebagai(admin, `select tabel from riwayat where tabel = 'pelaksana'`)).length).toBeGreaterThan(0)
})

test('C2: item CCO yang disetujui tidak bisa dipindah ke CCO lain', async () => {
  const c1 = (await one<{ id: string }>(db.sebagai(pengawas, `insert into cco (proyek_id, tanggal) values ($1, '2026-09-01') returning id`, [p]))).id
  await db.sebagai(pengawas, `insert into cco_item (cco_id, proyek_id, rab_item_id, uraian, satuan, volume_semula, volume_menjadi, harga_satuan) values ($1, $2, $3, 'Bata', 'm2', 100, 110, 1000)`, [c1, p, item])
  await db.sebagai(tl, `update cco set status = 'disetujui' where id = $1`, [c1])
  const c2 = (await one<{ id: string }>(db.sebagai(pengawas, `insert into cco (proyek_id, tanggal) values ($1, '2026-09-02') returning id`, [p]))).id
  await expect(db.sebagai(pengawas, `update cco_item set cco_id = $1 where cco_id = $2`, [c2, c1])).rejects.toThrow(/terkunci|tidak bisa/)
})

test('I1: mode demo hanya berlaku di kantor demo', async () => {
  await db.admin(`update pengguna set demo = true where id = $1`, [tl])
  await expect(db.sebagai(tl, `select demo_ganti_mode('pengawas')`)).rejects.toThrow(/kantor demo/)
  await db.admin(`update kantor set demo = true where id = $1`, [kantor])
  await db.sebagai(tl, `select demo_ganti_mode('pengawas')`)
})

const kunci = () => db.admin(`update proyek set status_rab = 'disahkan'`)
const harian = (id: string, tanggal: string, catatan: string) => JSON.stringify({ id, proyek_id: p, tanggal, catatan, tenaga: [], alat: [], material: [], kegiatan: [] })

test('I4: mengganti tanggal laporan memindahkan laporan itu; tanggal yang sudah punya laporan lain ditolak', async () => {
  await kunci()
  const a = '11111111-1111-4111-8111-111111111111'
  const b = '22222222-2222-4222-8222-222222222222'
  await db.sebagai(pengawas, `select simpan_harian($1)`, [harian(a, '2026-08-05', 'A')])
  await db.sebagai(pengawas, `select simpan_harian($1)`, [harian(a, '2026-08-06', 'A dipindah')])
  expect(await db.admin(`select tanggal::text t, catatan from laporan_harian`)).toEqual([{ t: '2026-08-06', catatan: 'A dipindah' }])
  await db.sebagai(pengawas, `select simpan_harian($1)`, [harian(b, '2026-08-07', 'B')])
  await expect(db.sebagai(pengawas, `select simpan_harian($1)`, [harian(b, '2026-08-06', 'B timpa A')])).rejects.toThrow(/sudah ada laporan/i)
  expect(await db.admin(`select catatan from laporan_harian order by tanggal`)).toEqual([{ catatan: 'A dipindah' }, { catatan: 'B' }])
})

test('I4: id baru untuk tanggal yang sudah punya laporan ditolak, bukan menimpa diam-diam', async () => {
  await kunci()
  await db.sebagai(pengawas, `select simpan_harian($1)`, [harian('11111111-1111-4111-8111-111111111111', '2026-08-05', 'Pengawas 1')])
  await expect(db.sebagai(pengawas, `select simpan_harian($1)`, [harian('33333333-3333-4333-8333-333333333333', '2026-08-05', 'Pengawas 2')])).rejects.toThrow(/sudah ada laporan/i)
})

test('I8: simpan_cco atomik — CCO dan itemnya tersimpan bersama', async () => {
  const id = (await one<{ simpan_cco: string }>(db.sebagai(pengawas, `select simpan_cco($1)`, [JSON.stringify({
    proyek_id: p, nomor: 'CCO-1', tanggal: '2026-09-01', alasan: 'Ukur ulang',
    item: [{ rab_item_id: item, uraian: 'Bata', satuan: 'm2', volume_semula: 100, volume_menjadi: 110, harga_satuan: 1000 }],
  })]))).simpan_cco
  expect(await db.admin(`select count(*)::int n from cco_item where cco_id = $1`, [id])).toEqual([{ n: 1 }])
  await expect(db.sebagai(pengawas, `select simpan_cco($1)`, [JSON.stringify({ id, proyek_id: p, nomor: 'CCO-1', tanggal: '2026-09-01', alasan: 'x',
    item: [{ rab_item_id: item, uraian: '', satuan: 'm2', volume_semula: 100, volume_menjadi: 110, harga_satuan: 1000 }] })])).rejects.toThrow()
  expect(await db.admin(`select count(*)::int n from cco_item where cco_id = $1`, [id])).toEqual([{ n: 1 }])
})

test('I12: item RAB yang sudah punya realisasi harian tidak bisa dihapus; proyek tetap bisa dihapus', async () => {
  await kunci()
  await db.sebagai(pengawas, `select simpan_harian($1)`, [JSON.stringify({ id: '11111111-1111-4111-8111-111111111111', proyek_id: p, tanggal: '2026-08-05', tenaga: [], alat: [], material: [], kegiatan: [{ rab_item_id: item, volume: '5' }] })])
  await db.admin(`update proyek set status_rab = 'draf'`)
  await expect(db.admin(`delete from rab_item where id = $1`, [item])).rejects.toThrow(/foreign key/)
  await db.admin(`delete from proyek where id = $1`, [p])
})
