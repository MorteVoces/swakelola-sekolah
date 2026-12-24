// @vitest-environment node
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, pengawas: string, admin: string, tl: string, p: string, kelas: string, manajemen: string, item: string
const one = async <T>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T
const ID = '11111111-1111-4111-8111-111111111111'

beforeEach(async () => {
  db = await buatDb()
  const kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan, tanggal_mulai, durasi_hari)
    values ($1, 'SDN', '20311677', 'SD', 2026, 1, '2026-08-03', 84) returning id`, [kantor]))).id
  for (const [u, j] of [[pengawas, 'pengawas'], [admin, 'admin']]) await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, $3)`, [p, u, j])
  const menu = async (n: number, kategori: string) => (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, $2, $3, 'M') returning id`, [p, n, kategori]))).id
  manajemen = await menu(1, 'management'); kelas = await menu(2, 'rehabilitasi')
  item = (await one<{ id: string }>(db.admin(`insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 1, 'Bata', 'm2', 100, 1000) returning id`, [p, kelas]))).id
  await db.admin(`insert into jadwal_item (proyek_id, rab_item_id, minggu_mulai, minggu_selesai) values ($1, $2, 1, 4)`, [p, item])
  await db.admin(`update proyek set status_rab = 'disahkan', status_jadwal = 'disahkan' where id = $1`, [p])
}, 30_000)

const usul = async (menuId: string | null) => (await one<{ id: string }>(db.sebagai(pengawas, 'select simpan_cco($1) id', [JSON.stringify({
  proyek_id: p, nomor: '01', tanggal: '2026-08-20', alasan: 'Tambah kanopi', item: [
    { rab_item_id: item, uraian: 'Bata', satuan: 'm2', volume_semula: 100, volume_menjadi: 110, harga_satuan: 1000 },
    { rab_item_id: null, menu_id: menuId, uraian: 'Kanopi', satuan: 'm2', volume_semula: 0, volume_menjadi: 40, harga_satuan: 5000 }],
})]))).id
const setujui = (c: string) => db.sebagai(tl, `update cco set status = 'disetujui' where id = $1 returning id`, [c])
const lapor = (tanggal: string, lain = {}) => db.sebagai(pengawas, 'select simpan_harian($1)', [JSON.stringify({ id: ID, proyek_id: p, tanggal, ...lain })])

test('pekerjaan baru di CCO jadi baris pelaksanaan setelah disetujui, terjadwal, dan bisa dilaporkan', async () => {
  const c = await usul(kelas)
  expect(await db.admin('select id from rab_item where cco_item_id is not null')).toHaveLength(0)
  await setujui(c)
  const r = await db.admin(`select id, menu_id, uraian, volume::float v, harga_manual::int h, kelompok from rab_item where cco_item_id is not null`)
  expect(r).toEqual([{ id: expect.any(String), menu_id: kelas, uraian: 'Kanopi', v: 0, h: 5000, kelompok: 'Pekerjaan tambah (01)' }])
  // 20 Agustus = minggu ke-3 dari 12
  expect(await db.admin('select minggu_mulai a, minggu_selesai z from jadwal_item where rab_item_id = $1', [r[0].id])).toEqual([{ a: 3, z: 12 }])
  await lapor('2026-08-21', { kegiatan: [{ rab_item_id: r[0].id, volume: '5' }] })
  expect(await db.admin('select volume::float v from harian_kegiatan')).toEqual([{ v: 5 }])
})

test('usulan tanpa bangunan masuk ke bangunan pertama yang bukan Management; bangunan proyek lain ditolak', async () => {
  await setujui(await usul(null))
  expect(await db.admin('select menu_id from rab_item where cco_item_id is not null')).toEqual([{ menu_id: kelas }])
  expect(manajemen).not.toBe(kelas)
  await expect(usul('99999999-9999-4999-8999-999999999999')).rejects.toThrow(/Bangunan tidak ada/)
})

test('baris CCO tidak bisa dibuat langsung, dan proyek dengan CCO disetujui tetap bisa dihapus Team Leader', async () => {
  const c = await usul(kelas)
  const ci = (await one<{ id: string }>(db.admin('select id from cco_item where rab_item_id is null'))).id
  await db.admin(`update proyek set status_rab = 'draf' where id = $1`, [p])
  await expect(db.sebagai(tl, `insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual, cco_item_id) values ($1, $2, 9, 'X', 'm2', 0, 1, $3)`, [p, kelas, ci])).rejects.toThrow(/dibuat otomatis/)
  await setujui(c)
  await db.sebagai(tl, 'delete from proyek where id = $1', [p])
  expect(await db.admin('select id from rab_item')).toEqual([])
})

test('RAB yang dibuka lagi bisa diminta dicek walau ada pekerjaan CCO', async () => {
  await setujui(await usul(kelas))
  await db.admin(`insert into rab_pengaturan (proyek_id, daerah, tahun) values ($1, 'Kota Bogor', 2026)`, [p]).catch(() => null)
  await db.sebagai(tl, 'select buka_kembali_rab($1)', [p])
  await db.admin(`insert into rab_pengaturan (proyek_id, daerah, tahun) values ($1, 'Kota Bogor', 2026) on conflict do nothing`, [p])
  await db.admin(`update rab_item set satuan = 'Ls' where id = $1`, [item])
  await db.sebagai(tl, 'select ajukan_rab($1, 1)', [p])
})

test('tanggal laporan harian: tidak boleh belum tiba, sebelum mulai, atau saat RAB masih draf', async () => {
  await expect(lapor('2099-01-01')).rejects.toThrow(/belum tiba/)
  await expect(lapor('2026-08-02')).rejects.toThrow(/sebelum tanggal mulai/)
  await db.admin(`update proyek set status_rab = 'draf' where id = $1`, [p])
  await expect(lapor('2026-08-04')).rejects.toThrow(/RAB belum dikunci/)
  await db.admin(`update proyek set status_rab = 'disahkan' where id = $1`, [p])
  await lapor('2026-08-04')
  // laporan lama tetap bisa diperbaiki walau tanggal mulai digeser atau RAB dibuka lagi
  await db.admin(`update proyek set status_rab = 'draf', tanggal_mulai = '2026-08-10' where id = $1`, [p])
  await lapor('2026-08-04', { catatan: 'Diperbaiki' })
  expect(await db.admin('select catatan from laporan_harian')).toEqual([{ catatan: 'Diperbaiki' }])
})

test('arsip proyek hanya oleh Team Leader', async () => {
  expect(await db.sebagai(pengawas, 'update proyek set diarsipkan_pada = now() where id = $1 returning id', [p])).toEqual([])
  expect(await db.sebagai(tl, 'update proyek set diarsipkan_pada = now() where id = $1 returning id', [p])).toHaveLength(1)
})

test('mutasi Logistik bisa ditautkan ke paket PBJ dan tetap ada bila paketnya dihapus', async () => {
  await db.sebagai(admin, `select simpan_pbj($1)`, [JSON.stringify({ id: ID, proyek_id: p, kategori: 'Semen', tanggal_perencanaan: '2026-08-04' })])
  await db.sebagai(admin, `insert into material_mutasi (proyek_id, tanggal, nama, satuan, jenis, volume, pbj_id) values ($1, '2026-08-05', 'Semen', 'zak', 'masuk', 10, $2)`, [p, ID])
  await db.sebagai(admin, 'delete from pbj where id = $1', [ID])
  expect(await db.admin('select nama, pbj_id from material_mutasi')).toEqual([{ nama: 'Semen', pbj_id: null }])
})
