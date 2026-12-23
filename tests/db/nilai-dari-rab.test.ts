// @vitest-environment node
// Nilai bantuan boleh kosong (0) saat proyek dibuat; diisi dari total RAB ketika RAB disahkan.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db
let kantorA: string, haidar: string
let p1: string

const one = async <T = Record<string, unknown>>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T

beforeEach(async () => {
  db = await buatDb()
  kantorA = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  haidar = await db.buatPengguna({ kantor: kantorA, nama: 'Haidar' })
  p1 = (await one<{ id: string }>(db.admin(
    `insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan)
     values ($1, 'SDN 1', '20311677', 'SD', 2026, 0) returning id`, [kantorA]))).id
  await db.admin('insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, $3)', [p1, haidar, 'perencana'])
  await db.admin(`insert into rab_pengaturan (proyek_id, daerah, tahun) values ($1, 'Wonogiri', 2026)`, [p1])
  const menu = (await one<{ id: string }>(db.admin(
    `insert into rab_menu (proyek_id, urutan, kategori, nama, jumlah, satuan) values ($1, 1, 'rehabilitasi', 'Ruang Kelas', 1, 'Ruang') returning id`, [p1]))).id
  await db.admin(`insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 1, 'Papan nama', 'ls', 1, 2500000)`, [p1, menu])
}, 60_000)

const nilai = async () => Number((await one<{ n: string }>(db.admin('select nilai_bantuan::text as n from proyek where id = $1', [p1]))).n)

test('nilai bantuan 0: sahkan RAB mengisinya dengan nilai RAB yang dikirim', async () => {
  await db.sebagai(haidar, 'select public.sahkan_rab($1, $2)', [p1, 2500000])
  expect(await nilai()).toBe(2500000)
})

test('nilai kontrak selalu mengikuti total RAB saat RAB dikunci (menimpa nilai lama)', async () => {
  await db.admin('update proyek set nilai_bantuan = 300000000 where id = $1', [p1])
  await db.sebagai(haidar, 'select public.sahkan_rab($1, $2)', [p1, 2500000])
  expect(await nilai()).toBe(2500000)
})

test('sinkron nilai kontrak: perencana/TL selama RAB terbuka; pengawas & admin ditolak; RAB terkunci ditolak; negatif ditolak', async () => {
  const pengawas = await db.buatPengguna({ kantor: kantorA, nama: 'Pengawas' })
  await db.admin('insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, $3)', [p1, pengawas, 'pengawas'])
  await db.sebagai(haidar, 'select public.sinkron_nilai_kontrak($1, $2)', [p1, 2750000])
  expect(await nilai()).toBe(2750000)
  await expect(db.sebagai(pengawas, 'select public.sinkron_nilai_kontrak($1, $2)', [p1, 1])).rejects.toThrow(/perencana/)
  await expect(db.sebagai(haidar, 'select public.sinkron_nilai_kontrak($1, $2)', [p1, -5])).rejects.toThrow()
  // pengawas mengecek lalu mengunci RAB; setelah itu nilai tidak bisa disinkron lagi
  await db.sebagai(pengawas, 'select public.sahkan_rab($1, $2)', [p1, 2500000])
  expect(await nilai()).toBe(2500000)
  await expect(db.sebagai(haidar, 'select public.sinkron_nilai_kontrak($1, $2)', [p1, 1])).rejects.toThrow(/terkunci/)
})

test('panggilan lama tanpa nilai tetap jalan dan nilai bantuan tetap 0', async () => {
  await db.sebagai(haidar, 'select public.sahkan_rab($1)', [p1])
  expect(await nilai()).toBe(0)
  const s = await one<{ status_rab: string }>(db.admin('select status_rab from proyek where id = $1', [p1]))
  expect(s.status_rab).toBe('disahkan')
})
