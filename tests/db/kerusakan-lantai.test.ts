// @vitest-environment node
// Formulir penilaian kerusakan per lantai, diisi Perencana (atau TL); format lama tidak disentuh.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, perencana: string, pengawas: string, luar: string, p: string, q: string, m: string, mLain: string
const id = async (sql: string, a: unknown[]) => (await db.admin(sql, a))[0].id as string
const SIMPAN = `insert into kerusakan_lantai (proyek_id, menu_id, lantai, tanggal_survei, isian) values ($1, $2, $3, '2026-09-30', $4)
  on conflict (menu_id, lantai) do update set isian = excluded.isian returning id`

beforeEach(async () => {
  db = await buatDb()
  const kantor = await id(`insert into kantor (nama) values ($1) returning id`, ['A'])
  perencana = await db.buatPengguna({ kantor, nama: 'Perencana' })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  luar = await db.buatPengguna({ kantor, nama: 'Luar' })
  const proyek = (npsn: string) => id(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', $2, 'SD', 2026, 1) returning id`, [kantor, npsn])
  const menu = (x: string) => id(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Gedung B') returning id`, [x])
  p = await proyek('20311677'); q = await proyek('20311678')
  m = await menu(p); mLain = await menu(q)
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'perencana'), ($1, $3, 'pengawas')`, [p, perencana, pengawas])
}, 30_000)

test('satu bangunan punya beberapa lantai; simpan ulang memperbarui; pengawas hanya membaca; luar tidak melihat', async () => {
  await db.sebagai(perencana, SIMPAN, [p, m, 1, '{"kolom":{"volume":1}}'])
  await db.sebagai(perencana, SIMPAN, [p, m, 2, '{}'])
  await db.sebagai(perencana, SIMPAN, [p, m, 1, '{"kolom":{"volume":9}}'])
  expect(await db.sebagai(pengawas, `select lantai, isian->'kolom'->>'volume' v from kerusakan_lantai order by lantai`)).toEqual([{ lantai: 1, v: '9' }, { lantai: 2, v: null }])
  expect(await db.sebagai(pengawas, `update kerusakan_lantai set lantai = 3 returning id`)).toEqual([])
  expect(await db.sebagai(pengawas, `delete from kerusakan_lantai returning id`)).toEqual([])
  await expect(db.sebagai(pengawas, SIMPAN, [p, m, 5, '{}'])).rejects.toThrow()
  expect(await db.sebagai(luar, `select id from kerusakan_lantai`)).toEqual([])
  expect(await db.sebagai(perencana, `delete from kerusakan_lantai where lantai = 2 returning lantai`)).toEqual([{ lantai: 2 }])
})

test('bangunan harus milik proyek yang sama; lantai 1–20; isian berupa objek; sketsa milik proyek itu', async () => {
  await expect(db.admin(SIMPAN, [p, mLain, 1, '{}'])).rejects.toThrow()
  await expect(db.admin(SIMPAN, [p, m, 0, '{}'])).rejects.toThrow()
  await expect(db.admin(SIMPAN, [p, m, 1, '[]'])).rejects.toThrow()
  await db.admin(SIMPAN, [p, m, 1, '{}'])
  await expect(db.admin(`update kerusakan_lantai set sketsa_path = $1`, [`${q}/sketsa-a.webp`])).rejects.toThrow()
  await db.admin(`update kerusakan_lantai set sketsa_path = $1`, [`${p}/sketsa-a.webp`])
})

test('Perencana mengunggah dan menghapus sketsa proyeknya, bukan berkas lain; pengawas dan proyek lain ditolak', async () => {
  const unggah = (uid: string, name: string) => db.sebagai(uid, `insert into storage.objects (bucket_id, name, metadata) values ('berkas', $1, '{"size": 10}') returning name`, [name])
  await unggah(perencana, `${p}/sketsa-a.webp`)
  await expect(unggah(perencana, `${p}/logo-a.png`)).rejects.toThrow()
  await expect(unggah(perencana, `${q}/sketsa-a.webp`)).rejects.toThrow()
  await expect(unggah(pengawas, `${p}/sketsa-b.webp`)).rejects.toThrow()
  await db.admin(`insert into storage.objects (bucket_id, name) values ('berkas', $1)`, [`${p}/logo-x.png`])
  expect(await db.sebagai(perencana, `delete from storage.objects where bucket_id = 'berkas' returning name`)).toEqual([{ name: `${p}/sketsa-a.webp` }])
})
