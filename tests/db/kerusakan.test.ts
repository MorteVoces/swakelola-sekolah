// @vitest-environment node
// Analisis kerusakan & kondisi eksisting per ruang (menu RAB), diisi Perencana (atau TL).
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, perencana: string, pengawas: string, luar: string, p: string, m: string, mLain: string
const one = async <T>(x: Promise<Record<string, unknown>[]>) => (await x)[0] as T
const KOMP = JSON.stringify([{ nama: 'Dinding', bobot: 20, rusak: 50, keterangan: 'Retak' }, { nama: 'Atap', bobot: 30, rusak: 40, keterangan: '' }])

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  perencana = await db.buatPengguna({ kantor, nama: 'Perencana' })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  luar = await db.buatPengguna({ kantor, nama: 'Luar' })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  const q = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN B', '20311678', 'SD', 2026, 1) returning id`, [kantor]))).id
  m = (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Ruang Kelas 1') returning id`, [p]))).id
  mLain = (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Ruang Lain') returning id`, [q]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'perencana'), ($1, $3, 'pengawas')`, [p, perencana, pengawas])
}, 30_000)

test('Perencana mengisi satu survei per ruang; simpan ulang memperbarui; pengawas hanya membaca; luar tidak melihat', async () => {
  const sql = `insert into kerusakan (proyek_id, menu_id, tanggal_survei, kondisi_eksisting, komponen) values ($1, $2, '2026-07-20', 'Plafon jebol', $3)
    on conflict (menu_id) do update set kondisi_eksisting = excluded.kondisi_eksisting, komponen = excluded.komponen returning id`
  await db.sebagai(perencana, sql, [p, m, KOMP])
  await db.sebagai(perencana, sql, [p, m, KOMP])
  expect(await db.admin(`select count(*)::int n from kerusakan`)).toEqual([{ n: 1 }])
  expect(await db.sebagai(pengawas, `select kondisi_eksisting from kerusakan`)).toEqual([{ kondisi_eksisting: 'Plafon jebol' }])
  await expect(db.sebagai(pengawas, `update kerusakan set kondisi_eksisting = 'x' returning id`)).resolves.toEqual([])
  expect(await db.sebagai(luar, `select id from kerusakan`)).toEqual([])
})

test('menu harus milik proyek yang sama; komponen wajib berupa daftar', async () => {
  await expect(db.admin(`insert into kerusakan (proyek_id, menu_id, tanggal_survei, komponen) values ($1, $2, '2026-07-20', '[]')`, [p, mLain])).rejects.toThrow()
  await expect(db.admin(`insert into kerusakan (proyek_id, menu_id, tanggal_survei, komponen) values ($1, $2, '2026-07-20', '{}')`, [p, m])).rejects.toThrow()
})

test('identitas bangunan (NUP, luas, lantai, koordinat) tersimpan sebagai objek; selain objek ditolak', async () => {
  await db.sebagai(perencana, `insert into kerusakan (proyek_id, menu_id, tanggal_survei, komponen, identitas) values ($1, $2, '2026-07-20', '[]', $3)`, [p, m, JSON.stringify({ luas: 84, jumlah_lantai: 1 })])
  expect(await db.sebagai(pengawas, `select identitas->>'luas' luas from kerusakan`)).toEqual([{ luas: '84' }])
  await expect(db.admin(`update kerusakan set identitas = '[]'`)).rejects.toThrow()
})
