// @vitest-environment node
// Backup data volume: segmen realisasi (Pengawas) & rencana (Perencana) per item RAB, simpan sekaligus lewat simpan_backup.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, pengawas: string, perencana: string, admin: string, luar: string, p: string, item: string, itemLain: string
const one = async <T>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  perencana = await db.buatPengguna({ kantor, nama: 'Perencana' })
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  luar = await db.buatPengguna({ kantor, nama: 'Luar' })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  const q = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN B', '20311678', 'SD', 2026, 1) returning id`, [kantor]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'pengawas'), ($1, $3, 'perencana'), ($1, $4, 'admin')`, [p, pengawas, perencana, admin])
  const m = (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Kelas') returning id`, [p]))).id
  item = (await one<{ id: string }>(db.admin(`insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 1, 'Bata', 'm2', 100, 1000) returning id`, [p, m]))).id
  const mq = (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Kelas B') returning id`, [q]))).id
  itemLain = (await one<{ id: string }>(db.admin(`insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 1, 'Bata', 'm2', 100, 1000) returning id`, [q, mq]))).id
}, 30_000)

const simpan = (uid: string, jenis: string, segmen: unknown[], i = item, proyek = p) =>
  db.sebagai(uid, `select simpan_backup($1)`, [JSON.stringify({ proyek_id: proyek, rab_item_id: i, jenis, segmen })])

test('pengawas menyimpan segmen realisasi; simpan ulang mengganti seluruh segmen; urutan & isian kosong tersimpan', async () => {
  await simpan(pengawas, 'realisasi', [{ label: 'A1', qty: 1, p: 4, l: 3 }, { label: 'A2', p: 2.5, l: '' }])
  await simpan(pengawas, 'realisasi', [{ label: 'B1', qty: 2, p: 5, l: 3, koef: 0.617 }])
  expect(await db.sebagai(admin, `select label, qty::float, p::float, l::float, t, koef::float, urutan from backup_segmen order by urutan`))
    .toEqual([{ label: 'B1', qty: 2, p: 5, l: 3, t: null, koef: 0.617, urutan: 1 }])
  expect(await db.sebagai(luar, `select id from backup_segmen`)).toEqual([])
})

test('realisasi hanya Pengawas/TL; rencana hanya Perencana/TL; gagal = tidak ada yang berubah', async () => {
  await simpan(pengawas, 'realisasi', [{ label: 'A1', p: 4 }])
  await expect(simpan(perencana, 'realisasi', [])).rejects.toThrow(/Tidak berhak/)
  await expect(simpan(admin, 'realisasi', [{ p: 1 }])).rejects.toThrow(/Tidak berhak/)
  await expect(simpan(pengawas, 'rencana', [{ p: 1 }])).rejects.toThrow(/Tidak berhak/)
  await simpan(perencana, 'rencana', [{ label: 'R1', p: 10 }])
  expect(await db.admin(`select jenis, label from backup_segmen order by jenis`)).toEqual([{ jenis: 'realisasi', label: 'A1' }, { jenis: 'rencana', label: 'R1' }])
  await expect(db.sebagai(admin, `delete from backup_segmen returning id`)).resolves.toEqual([])
})

test('item harus milik proyek yang sama; jenis & segmen diperiksa', async () => {
  await expect(simpan(pengawas, 'realisasi', [{ p: 1 }], itemLain)).rejects.toThrow(/Item RAB tidak ditemukan/)
  await expect(simpan(pengawas, 'lain', [])).rejects.toThrow(/Jenis backup/)
  await expect(db.sebagai(pengawas, `select simpan_backup($1)`, [JSON.stringify({ proyek_id: p, rab_item_id: item, jenis: 'realisasi', segmen: {} })])).rejects.toThrow(/daftar/)
})

test('hapus item RAB ikut menghapus segmennya', async () => {
  await simpan(pengawas, 'realisasi', [{ p: 1 }])
  await db.admin(`delete from rab_item where id = $1`, [item])
  expect(await db.admin(`select count(*)::int n from backup_segmen`)).toEqual([{ n: 0 }])
})

test('pencatat tidak bisa dipalsukan saat insert; segmen dibatasi 500', async () => {
  await db.sebagai(pengawas, `insert into backup_segmen (proyek_id, rab_item_id, jenis, dibuat_oleh) values ($1, $2, 'realisasi', $3)`, [p, item, admin])
  expect(await db.admin(`select dibuat_oleh from backup_segmen`)).toEqual([{ dibuat_oleh: pengawas }])
  await expect(simpan(pengawas, 'realisasi', Array.from({ length: 501 }, () => ({ p: 1 })))).rejects.toThrow(/terlalu banyak/)
})

test('backup rencana (perencana) langsung menjadi volume item RAB selama draf; ditolak setelah RAB disahkan', async () => {
  await simpan(perencana, 'rencana', [{ label: 'A', qty: 2, p: 3, l: 2.5 }, { label: 'B', p: 4, koef: 0.5 }, { label: 'kosong', koef: 9 }])
  expect(await db.admin(`select volume::text v from rab_item where id = $1`, [item])).toEqual([{ v: '17.0000' }])
  await simpan(perencana, 'rencana', [])
  expect(await db.admin(`select volume::text v from rab_item where id = $1`, [item])).toEqual([{ v: '17.0000' }])
  await simpan(pengawas, 'realisasi', [{ p: 99 }])
  expect(await db.admin(`select volume::text v from rab_item where id = $1`, [item])).toEqual([{ v: '17.0000' }])
  await db.admin(`update proyek set status_rab = 'disahkan' where id = $1`, [p])
  await expect(simpan(perencana, 'rencana', [{ p: 5 }])).rejects.toThrow()
  expect(await db.admin(`select count(*)::int n from backup_segmen where jenis = 'rencana'`)).toEqual([{ n: 0 }])
})

test('perhitungan rencana berupa rumus: teks rumus tersimpan, volume item = hasilnya; rumus dibatasi 500 karakter', async () => {
  await simpan(perencana, 'rencana', [{ label: '', rumus: '6,97 × 8,12 + 0,232 × 3,335', qty: 57.3701 }])
  expect(await db.admin(`select rumus, qty::text q from backup_segmen where rab_item_id = $1`, [item])).toEqual([{ rumus: '6,97 × 8,12 + 0,232 × 3,335', q: '57.3701' }])
  expect(await db.admin(`select volume::text v from rab_item where id = $1`, [item])).toEqual([{ v: '57.3701' }])
  await expect(simpan(perencana, 'rencana', [{ rumus: '1+'.repeat(260) + '1', qty: 261 }])).rejects.toThrow()
})

test('beberapa baris rumus dan koefisien besi: volume item = Σ (hasil rumus × koefisien)', async () => {
  await simpan(perencana, 'rencana', [{ label: '', rumus: '10 × 2', qty: 20 }, { label: '', rumus: '12 × 4,5', qty: 54, koef: 0.617 }])
  expect(await db.admin(`select rumus, koef::float k from backup_segmen where rab_item_id = $1 order by urutan`, [item])).toEqual([{ rumus: '10 × 2', k: null }, { rumus: '12 × 4,5', k: 0.617 }])
  expect(await db.admin(`select volume::text v from rab_item where id = $1`, [item])).toEqual([{ v: '53.3180' }])
})

test('keterangan volume: perencana mengisi selama draf; pengawas, RAB menunggu dicek, dan teks > 500 karakter ditolak', async () => {
  const isi = (uid: string, teks: string) => db.sebagai(uid, `update rab_item set keterangan_volume = $2 where id = $1 returning keterangan_volume k`, [item, teks])
  expect(await db.admin(`select keterangan_volume k from rab_item where id = $1`, [item])).toEqual([{ k: '' }])
  expect(await isi(perencana, 'Ukur dari as ke as')).toEqual([{ k: 'Ukur dari as ke as' }])
  expect(await isi(pengawas, 'x').catch(() => [])).toEqual([])
  await expect(isi(perencana, 'x'.repeat(501))).rejects.toThrow()
  await db.admin(`update proyek set rab_diajukan_pada = now() where id = $1`, [p])
  expect(await isi(perencana, 'y').catch(() => [])).toEqual([])
  expect(await db.admin(`select keterangan_volume k from rab_item where id = $1`, [item])).toEqual([{ k: 'Ukur dari as ke as' }])
})
