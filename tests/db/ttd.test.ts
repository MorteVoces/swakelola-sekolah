// @vitest-environment node
// Basis data penanda tangan per kantor, susunan tanda tangan per jenis dokumen, dan teks dokumen yang diubah di kertas.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, kantorB: string, perencana: string, admin: string, pengawas: string, luar: string, p: string
const one = async <T>(x: Promise<Record<string, unknown>[]>) => (await x)[0] as T

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  kantorB = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('B') returning id`))).id
  perencana = await db.buatPengguna({ kantor, nama: 'Perencana' })
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  luar = await db.buatPengguna({ kantor: kantorB, nama: 'Kantor lain' })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'perencana'), ($1, $3, 'admin'), ($1, $4, 'pengawas')`, [p, perencana, admin, pengawas])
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

const boleh = async (oleh: string, dokumen: string) => {
  try { await db.sebagai(oleh, `insert into ttd_dokumen (proyek_id, dokumen) values ($1, $2)`, [p, dokumen]); return true } catch (e) {
    expect(String(e)).toMatch(/row-level security/)
    return false
  } finally { await db.admin(`delete from ttd_dokumen`) }
}

test('tanda tangan & teks diatur pemilik dokumennya; kantor lain tidak melihat', async () => {
  const hasil: Record<string, boolean[]> = {}
  for (const d of ['rencana-rab', 'lapangan-harian', 'keuangan-buku-bku', 'umum-kurva-s']) hasil[d] = [await boleh(perencana, d), await boleh(pengawas, d), await boleh(admin, d), await boleh(luar, d)]
  expect(hasil).toEqual({
    'rencana-rab': [true, false, false, false], 'lapangan-harian': [false, true, true, false],
    'keuangan-buku-bku': [false, false, true, false], 'umum-kurva-s': [true, true, true, false],
  })
  await db.sebagai(pengawas, `insert into teks_dokumen (proyek_id, dokumen, lembar, kunci, teks) values ($1, 'lapangan-mingguan', 'mingguan/3', 'judul', 'LAPORAN')`, [p])
  expect(await db.sebagai(perencana, `select teks, dibuat_oleh = $1 as oleh from teks_dokumen`, [pengawas])).toEqual([{ teks: 'LAPORAN', oleh: true }])
  expect(await db.sebagai(luar, `select teks from teks_dokumen`)).toEqual([])
  expect(await db.sebagai(perencana, `update teks_dokumen set teks = 'X' returning teks`)).toEqual([])
  expect(await db.sebagai(perencana, `delete from teks_dokumen returning teks`)).toEqual([])
  // Tidak bisa dipindah ke dokumen milik peran lain; teks kosong = barisnya dihapus, bukan disimpan
  await expect(db.sebagai(pengawas, `update teks_dokumen set dokumen = 'rencana-rab'`)).rejects.toThrow(/row-level security/)
  await expect(db.sebagai(pengawas, `update teks_dokumen set teks = ' '`)).rejects.toThrow()
  expect(await db.admin(`select baris_id from riwayat where tabel = 'teks_dokumen' and aksi = 'tambah'`)).toEqual([{ baris_id: `${p}|lapangan-mingguan|mingguan/3|judul` }])
})
