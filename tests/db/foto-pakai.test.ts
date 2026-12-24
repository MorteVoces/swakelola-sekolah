// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, pengawas: string, lain: string, admin: string, tl: string, p: string, p2: string, item: string, f1: string, f2: string, fLain: string
const one = async <T>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T

beforeEach(async () => {
  db = await buatDb()
  const kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  lain = await db.buatPengguna({ kantor, nama: 'Pengawas Lain' })
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  const proyek = async () => (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  p = await proyek(); p2 = await proyek()
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'pengawas'), ($1, $3, 'admin'), ($4, $5, 'pengawas')`, [p, pengawas, admin, p2, lain])
  const m = (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Kelas') returning id`, [p]))).id
  item = (await one<{ id: string }>(db.admin(`insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 1, 'Bata', 'm2', 100, 1000) returning id`, [p, m]))).id
  const foto = async (uid: string, proyekId: string) => {
    const id = randomUUID()
    await db.sebagai(uid, `insert into foto (id, proyek_id, tahap, sumber, path, path_thumb, ukuran_byte) values ($1, $2, 'progres', 'kamera', $3, $4, 1)`, [id, proyekId, `${proyekId}/${id}.webp`, `${proyekId}/${id}-t.webp`])
    return id
  }
  f1 = await foto(pengawas, p); f2 = await foto(pengawas, p); fLain = await foto(lain, p2)
}, 30_000)

const pakai = (uid: string, foto: string, kolom: string, nilai: string, proyek = p) =>
  db.sebagai(uid, `insert into foto_pakai (foto_id, proyek_id, ${kolom}) values ($1, $2, $3) on conflict (foto_id, tanggal, rab_item_id, cco_id) do nothing returning id`, [foto, proyek, nilai])
const simpan = (uid: string, o: object = {}) => one<{ id: string }>(db.sebagai(uid, 'select simpan_cco($1) id', [JSON.stringify({
  proyek_id: p, nomor: 'CCO-01', tanggal: '2026-09-01', alasan: 'Ukuran lapangan',
  item: [{ rab_item_id: item, uraian: 'Bata', satuan: 'm2', volume_semula: 100, volume_menjadi: 110, harga_satuan: 1000 }], ...o })])).then((r) => r.id)
const status = async (c: string) => (await one<{ status: string }>(db.admin('select status from cco where id = $1', [c]))).status
const fotoCco = async (c: string) => (await db.admin('select foto_id from foto_pakai where cco_id = $1', [c])).map((x) => x.foto_id).sort()

test('satu foto dipakai di beberapa tanggal dan item sekaligus; dipakai dua kali di tempat sama tidak menggandakan', async () => {
  await pakai(pengawas, f1, 'tanggal', '2026-09-02')
  await pakai(pengawas, f1, 'tanggal', '2026-09-03')
  await pakai(pengawas, f1, 'rab_item_id', item)
  expect(await pakai(pengawas, f1, 'tanggal', '2026-09-03')).toEqual([])
  expect(await db.sebagai(admin, 'select id from foto_pakai where foto_id = $1', [f1])).toHaveLength(3)
  await db.sebagai(pengawas, 'delete from foto where id = $1', [f1])
  expect(await db.admin('select id from foto_pakai')).toEqual([])
})

test('satu baris satu tujuan; foto proyek lain ditolak', async () => {
  await expect(db.sebagai(pengawas, `insert into foto_pakai (foto_id, proyek_id) values ($1, $2)`, [f1, p])).rejects.toThrow(/satu_tujuan/)
  await expect(db.sebagai(pengawas, `insert into foto_pakai (foto_id, proyek_id, tanggal, rab_item_id) values ($1, $2, '2026-09-02', $3)`, [f1, p, item])).rejects.toThrow(/satu_tujuan/)
  await expect(pakai(pengawas, fLain, 'tanggal', '2026-09-02')).rejects.toThrow(/foreign key/)
})

test('hanya Pengawas/TL proyek itu yang mengatur; Admin melihat; proyek lain tidak melihat', async () => {
  await pakai(pengawas, f1, 'tanggal', '2026-09-02')
  await expect(pakai(admin, f1, 'tanggal', '2026-09-04')).rejects.toThrow(/row-level security/)
  await expect(pakai(lain, f1, 'tanggal', '2026-09-04')).rejects.toThrow(/row-level security/)
  expect(await db.sebagai(admin, 'delete from foto_pakai returning id')).toEqual([])
  expect(await db.sebagai(lain, 'select id from foto_pakai')).toEqual([])
  expect(await db.sebagai(tl, 'delete from foto_pakai returning id')).toHaveLength(1)
})

test('foto ikut disimpan bersama CCO; tanpa daftar foto tidak diubah', async () => {
  const c = await simpan(pengawas, { foto: [f1, f2] })
  expect(await fotoCco(c)).toEqual([f1, f2].sort())
  await simpan(pengawas, { id: c })
  expect(await fotoCco(c)).toHaveLength(2)
  await simpan(pengawas, { id: c, foto: [f2] })
  expect(await fotoCco(c)).toEqual([f2])
  await simpan(pengawas, { id: c, foto: [] })
  expect(await fotoCco(c)).toEqual([])
  await expect(simpan(pengawas, { foto: [fLain] })).rejects.toThrow(/foreign key/)
})

test('foto CCO yang disetujui terkunci untuk Pengawas; menghapus proyek tetap bisa', async () => {
  const c = await simpan(pengawas, { foto: [f1] })
  await db.sebagai(tl, `update cco set status = 'disetujui' where id = $1`, [c])
  await expect(pakai(pengawas, f2, 'cco_id', c)).rejects.toThrow(/terkunci/)
  await expect(db.sebagai(pengawas, 'delete from foto_pakai where cco_id = $1', [c])).rejects.toThrow(/terkunci/)
  await expect(db.sebagai(pengawas, 'delete from foto where id = $1', [f1])).rejects.toThrow(/terkunci/)
  await db.sebagai(tl, 'delete from proyek where id = $1', [p])
  expect(await db.admin('select id from foto_pakai')).toEqual([])
})

test('CCO disimpan sebagai draf lalu diajukan; draf tidak bisa langsung disetujui', async () => {
  const c = await simpan(pengawas, { status: 'draf', alasan: '', item: [] })
  expect(await status(c)).toBe('draf')
  await expect(db.sebagai(tl, `update cco set status = 'disetujui' where id = $1`, [c])).rejects.toThrow(/masih draf/)
  await simpan(pengawas, { id: c, status: 'usulan' })
  expect(await status(c)).toBe('usulan')
  await db.sebagai(tl, `update cco set status = 'disetujui' where id = $1`, [c])
  await expect(simpan(pengawas, { id: c, status: 'draf' })).rejects.toThrow(/terkunci/)
  await expect(simpan(tl, { status: 'disetujui' })).rejects.toThrow(/draf atau usulan/)
})

test('tanpa status = usulan (perilaku lama)', async () => {
  expect(await status(await simpan(pengawas))).toBe('usulan')
})
