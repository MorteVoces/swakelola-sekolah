// @vitest-environment node
// Basis data penanda tangan per kantor & susunan tanda tangan per dokumen (analisis kerusakan).
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, kantorB: string, perencana: string, admin: string, luar: string, p: string
const one = async <T>(x: Promise<Record<string, unknown>[]>) => (await x)[0] as T

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  kantorB = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('B') returning id`))).id
  perencana = await db.buatPengguna({ kantor, nama: 'Perencana' })
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  luar = await db.buatPengguna({ kantor: kantorB, nama: 'Kantor lain' })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'perencana'), ($1, $3, 'admin')`, [p, perencana, admin])
}, 30_000)

test('penanda tangan dipakai bersama satu kantor; kantor lain tidak melihat; kantor diisi otomatis', async () => {
  await db.sebagai(perencana, `insert into penanda_tangan (jabatan, nama, nip, instansi) values ('Kepala Dinas', 'Drs. Contoh', '1970', 'Disdik Kota Bogor')`)
  expect(await db.admin(`select kantor_id = $1 as ok, dibuat_oleh = $2 as oleh from penanda_tangan`, [kantor, perencana])).toEqual([{ ok: true, oleh: true }])
  expect(await db.sebagai(admin, `select nama from penanda_tangan`)).toEqual([{ nama: 'Drs. Contoh' }])
  expect(await db.sebagai(luar, `select nama from penanda_tangan`)).toEqual([])
  await expect(db.sebagai(luar, `insert into penanda_tangan (kantor_id, jabatan, nama) values ($1, 'X', 'Y')`, [kantor])).rejects.toThrow()
})

test('susunan tanda tangan dokumen: perencana menulis, admin hanya baca, maksimal 6 kolom', async () => {
  const kolom = JSON.stringify([{ judul: 'Petugas Survei', sumber: 'tulis', nama: 'A' }])
  await db.sebagai(perencana, `insert into ttd_dokumen (proyek_id, dokumen, kolom) values ($1, 'kerusakan', $2)`, [p, kolom])
  expect(await db.sebagai(admin, `select kolom->0->>'judul' j from ttd_dokumen`)).toEqual([{ j: 'Petugas Survei' }])
  await expect(db.sebagai(admin, `update ttd_dokumen set kolom = '[]' returning dokumen`)).resolves.toEqual([])
  await expect(db.sebagai(perencana, `update ttd_dokumen set kolom = $1`, [JSON.stringify(Array(7).fill({ judul: 'x' }))])).rejects.toThrow()
  await expect(db.sebagai(perencana, `insert into ttd_dokumen (proyek_id, dokumen) values ($1, 'lain')`, [p])).rejects.toThrow()
})
