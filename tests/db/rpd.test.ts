// @vitest-environment node
// RPD (Rencana Penggunaan Dana): persen biaya administrasi & isian per menu (volume tampilan, mebelair), ditulis Perencana atau TL.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, perencana: string, admin: string, luar: string, p: string, m: string, mLain: string
const one = async <T>(x: Promise<Record<string, unknown>[]>) => (await x)[0] as T

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  perencana = await db.buatPengguna({ kantor, nama: 'Perencana' })
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  luar = await db.buatPengguna({ kantor, nama: 'Luar' })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  const q = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN B', '20311678', 'SD', 2026, 1) returning id`, [kantor]))).id
  m = (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Ruang Kelas') returning id`, [p]))).id
  mLain = (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Ruang Lain') returning id`, [q]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'perencana'), ($1, $3, 'admin')`, [p, perencana, admin])
}, 30_000)

const simpanAtur = (uid: string, persen: number) => db.sebagai(uid, `insert into rpd_pengaturan (proyek_id, persen_perencanaan) values ($1, $2)
  on conflict (proyek_id) do update set persen_perencanaan = excluded.persen_perencanaan returning proyek_id`, [p, persen])
const simpanMenu = (uid: string, menu: string, mebelair: number) => db.sebagai(uid, `insert into rpd_menu (proyek_id, menu_id, volume, satuan, mebelair) values ($1, $2, 112, 'm²', $3)
  on conflict (menu_id) do update set mebelair = excluded.mebelair returning menu_id`, [p, menu, mebelair])

test('Perencana mengisi persen & mebelair; bawaan 2,28/2,75/3,10; admin hanya membaca; luar tidak melihat', async () => {
  await simpanAtur(perencana, 2.5)
  expect(await db.admin(`select persen_perencanaan::float a, persen_pengawasan::float b, persen_pengelolaan::float c from rpd_pengaturan`))
    .toEqual([{ a: 2.5, b: 2.75, c: 3.1 }])
  await simpanMenu(perencana, m, 39_475_060)
  await simpanMenu(perencana, m, 40_000_000)
  expect(await db.sebagai(admin, `select mebelair::bigint::text m from rpd_menu`)).toEqual([{ m: '40000000' }])
  await expect(simpanAtur(admin, 9)).rejects.toThrow()
  await expect(db.sebagai(admin, `update rpd_menu set mebelair = 1 returning menu_id`)).resolves.toEqual([])
  expect(await db.sebagai(luar, `select menu_id from rpd_menu`)).toEqual([])
  expect(await db.sebagai(luar, `select proyek_id from rpd_pengaturan`)).toEqual([])
})

test('menu harus milik proyek yang sama; persen 0-100; mebelair tidak negatif', async () => {
  await expect(db.admin(`insert into rpd_menu (proyek_id, menu_id) values ($1, $2)`, [p, mLain])).rejects.toThrow()
  await expect(db.admin(`insert into rpd_pengaturan (proyek_id, persen_pengawasan) values ($1, 101)`, [p])).rejects.toThrow()
  await expect(db.admin(`insert into rpd_menu (proyek_id, menu_id, mebelair) values ($1, $2, -1)`, [p, m])).rejects.toThrow()
})

test('pencatat dokumen sekolah & RPD tidak bisa diubah lewat update', async () => {
  await simpanAtur(perencana, 2.5)
  await db.admin(`update rpd_pengaturan set dibuat_oleh = $1`, [luar])
  expect(await db.admin(`select dibuat_oleh from rpd_pengaturan`)).toEqual([{ dibuat_oleh: perencana }])
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'pengawas')`, [p, luar])
  await db.sebagai(admin, `insert into dokumen_sekolah (proyek_id, jenis, nomor) values ($1, 'kemajuan', 'X')`, [p])
  await db.admin(`update dokumen_sekolah set dibuat_oleh = $1`, [luar])
  expect(await db.admin(`select dibuat_oleh from dokumen_sekolah`)).toEqual([{ dibuat_oleh: admin }])
})

test('pencatat RPD & dokumen sekolah tidak bisa dipalsukan saat insert', async () => {
  await db.sebagai(perencana, `insert into rpd_pengaturan (proyek_id, dibuat_oleh) values ($1, $2)`, [p, luar])
  expect(await db.admin(`select dibuat_oleh from rpd_pengaturan`)).toEqual([{ dibuat_oleh: perencana }])
  await db.sebagai(perencana, `insert into rpd_menu (proyek_id, menu_id, dibuat_oleh) values ($1, $2, $3)`, [p, m, luar])
  expect(await db.admin(`select dibuat_oleh from rpd_menu`)).toEqual([{ dibuat_oleh: perencana }])
  await db.sebagai(admin, `insert into dokumen_sekolah (proyek_id, jenis, nomor, dibuat_oleh) values ($1, 'kemajuan', 'X', $2)`, [p, luar])
  expect(await db.admin(`select dibuat_oleh from dokumen_sekolah`)).toEqual([{ dibuat_oleh: admin }])
})
