// @vitest-environment node
// Kop surat (logo, instansi, kontak) dan tanda tangan pejabat (opsional), berkas di bucket privat 'berkas'.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, tl: string, pengawas: string, luar: string, p: string, q: string
const one = async <T>(x: Promise<Record<string, unknown>[]>) => (await x)[0] as T
const objek = (uid: string, name: string) =>
  db.sebagai(uid, `insert into storage.objects (bucket_id, name, metadata) values ('berkas', $1, '{"size": 10}') returning name`, [name])

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  luar = await db.buatPengguna({ kantor, nama: 'Bukan anggota' })
  const buat = async () => (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  p = await buat()
  q = await buat()
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'pengawas')`, [p, pengawas])
  await db.admin(`insert into pejabat_proyek (proyek_id, peran, nama) values ($1, 'kepala_sekolah', 'Bu Kepala')`, [p])
}, 30_000)

test('TL mengisi kop surat proyek; anggota lain tidak bisa', async () => {
  await db.sebagai(tl, `update proyek set logo_path = $2, kop_instansi = 'PEMERINTAH KOTA BOGOR', telepon = '0251', email = 'sd@x.id' where id = $1`, [p, `${p}/logo-1.png`])
  expect(await db.admin(`select logo_path, kop_instansi, telepon, email from proyek where id = $1`, [p]))
    .toEqual([{ logo_path: `${p}/logo-1.png`, kop_instansi: 'PEMERINTAH KOTA BOGOR', telepon: '0251', email: 'sd@x.id' }])
  const r = await db.sebagai(pengawas, `update proyek set kop_instansi = 'X' where id = $1 returning id`, [p]).catch(() => [])
  expect(r).toEqual([])
})

test('tanda tangan pejabat tetap ada setelah data proyek disimpan ulang', async () => {
  await db.sebagai(tl, `update pejabat_proyek set ttd_path = $2 where proyek_id = $1 and peran = 'kepala_sekolah'`, [p, `${p}/ttd-kepala_sekolah-1.png`])
  await db.sebagai(tl, `select simpan_proyek($1, $2, $3)`, [p,
    JSON.stringify({ nama_sekolah: 'SDN', npsn: '20311677', jenjang: 'SD', tahun_anggaran: 2026, nilai_bantuan: 1 }),
    JSON.stringify([{ peran: 'kepala_sekolah', nama: 'Bu Kepala, S.Pd', nip: '' }])])
  expect(await db.admin(`select nama, ttd_path from pejabat_proyek where proyek_id = $1`, [p]))
    .toEqual([{ nama: 'Bu Kepala, S.Pd', ttd_path: `${p}/ttd-kepala_sekolah-1.png` }])
})

test('pejabat diganti orang lain: tanda tangan lama dilepas (gelar saja yang berubah tidak)', async () => {
  const simpan = (nama: string, nip = '') => db.sebagai(tl, `select simpan_proyek($1, $2, $3)`, [p,
    JSON.stringify({ nama_sekolah: 'SDN', npsn: '20311677', jenjang: 'SD', tahun_anggaran: 2026, nilai_bantuan: 1 }),
    JSON.stringify([{ peran: 'kepala_sekolah', nama, nip }])])
  const ttd = async () => (await one<{ ttd_path: string | null }>(db.admin(`select ttd_path from pejabat_proyek where proyek_id = $1`, [p]))).ttd_path
  await db.sebagai(tl, `update pejabat_proyek set ttd_path = $2 where proyek_id = $1`, [p, `${p}/ttd-kepala_sekolah-1.png`])
  await simpan('Hj. Bu Kepala, S.Pd., M.M.', '197203141998022003')
  expect(await ttd()).toBe(`${p}/ttd-kepala_sekolah-1.png`)
  await simpan('Hj. Bu Kepala, S.Pd., M.M.', '198001012005012001')
  expect(await ttd()).toBeNull()
  await db.sebagai(tl, `update pejabat_proyek set ttd_path = $2 where proyek_id = $1`, [p, `${p}/ttd-kepala_sekolah-2.png`])
  await simpan('Pak Pengganti, S.Pd.')
  expect(await ttd()).toBeNull()
})

test('berkas kop/ttd: TL proyek boleh unggah & hapus, anggota hanya baca, bukan anggota tidak melihat', async () => {
  await objek(tl, `${p}/logo-1.png`)
  await expect(objek(pengawas, `${p}/logo-2.png`)).rejects.toThrow()
  expect(await db.sebagai(pengawas, `select name from storage.objects where bucket_id = 'berkas'`)).toEqual([{ name: `${p}/logo-1.png` }])
  expect(await db.sebagai(luar, `select name from storage.objects where bucket_id = 'berkas'`)).toEqual([])
  expect(await db.sebagai(pengawas, `delete from storage.objects where bucket_id = 'berkas' returning name`)).toEqual([])
  expect(await db.sebagai(tl, `delete from storage.objects where bucket_id = 'berkas' returning name`)).toEqual([{ name: `${p}/logo-1.png` }])
  expect(q).toBeTruthy()
})
