// @vitest-environment node
import { beforeEach, describe, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db
let kantorA: string
let haidar: string, rina: string, budi: string
let p1: string, p2: string
let sdPekerja: string, sdSemen: string, ahspA1: string, menu1: string

const one = async <T = Record<string, unknown>>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T

async function buatProyek(kantor: string, nama: string) {
  const r = await one<{ id: string }>(
    db.admin(
      `insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan)
       values ($1, $2, '20311677', 'SD', 2026, 300000000) returning id`,
      [kantor, nama],
    ),
  )
  return r.id
}
const tugaskan = (p: string, u: string, j: string) =>
  db.admin('insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, $3)', [p, u, j])

beforeEach(async () => {
  db = await buatDb()
  kantorA = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  haidar = await db.buatPengguna({ kantor: kantorA, nama: 'Haidar' })
  rina = await db.buatPengguna({ kantor: kantorA, nama: 'Rina' })
  budi = await db.buatPengguna({ kantor: kantorA, nama: 'Budi' })
  p1 = await buatProyek(kantorA, 'SDN 1')
  p2 = await buatProyek(kantorA, 'SDN 2')
  await tugaskan(p1, haidar, 'perencana')
  await tugaskan(p2, rina, 'perencana')
  await tugaskan(p1, budi, 'pengawas')

  sdPekerja = (await one<{ id: string }>(db.admin(
    `insert into sumber_daya (kantor_id, kode, nama, jenis, satuan) values ($1, 'L.01', 'Pekerja', 'upah', 'OH') returning id`, [kantorA]))).id
  sdSemen = (await one<{ id: string }>(db.admin(
    `insert into sumber_daya (kantor_id, kode, nama, jenis, satuan) values ($1, 'M.01', 'Semen', 'bahan', 'kg') returning id`, [kantorA]))).id
  await db.admin(`insert into harga_dasar (sumber_daya_id, daerah, tahun, harga) values ($1, 'Wonogiri', 2026, 105000), ($2, 'Wonogiri', 2026, 1300), ($2, 'Jakarta', 2026, 1500)`, [sdPekerja, sdSemen])
  ahspA1 = (await one<{ id: string }>(db.admin(
    `insert into ahsp (kantor_id, kode, uraian, satuan) values ($1, 'A.1', 'Pasangan bata', 'm2') returning id`, [kantorA]))).id
  await db.admin(`insert into ahsp_komponen (ahsp_id, sumber_daya_id, koefisien) values ($1, $2, 0.3), ($1, $3, 11.5)`, [ahspA1, sdPekerja, sdSemen])
  await db.admin(`insert into rab_pengaturan (proyek_id, daerah, tahun) values ($1, 'Wonogiri', 2026)`, [p1])
  menu1 = (await one<{ id: string }>(db.admin(
    `insert into rab_menu (proyek_id, urutan, kategori, nama, jumlah, satuan) values ($1, 1, 'rehabilitasi', 'Ruang Kelas', 2, 'Ruang') returning id`, [p1]))).id
  await (one<{ id: string }>(db.admin(
    `insert into rab_item (proyek_id, menu_id, urutan, ahsp_id, uraian, satuan, volume) values ($1, $2, 1, $3, 'Pasangan bata', 'm2', 12.5) returning id`, [p1, menu1, ahspA1])))
}, 60_000)


describe('PPN di pengaturan RAB', () => {
  const ubahPpn = (uid: string) =>
    db.sebagai(uid, `update rab_pengaturan set ppn_aktif = true, ppn_persen = 11 where proyek_id = $1 returning proyek_id`, [p1])

  test('perencana mengubah PPN selagi RAB draf', async () => {
    expect(await ubahPpn(haidar)).toHaveLength(1)
    const r = await one<{ ppn_aktif: boolean; ppn_persen: string }>(db.admin('select ppn_aktif, ppn_persen::text as ppn_persen from rab_pengaturan where proyek_id = $1', [p1]))
    expect(r).toEqual({ ppn_aktif: true, ppn_persen: '11.00' })
  })

  test('PPN bawaan aktif 11% (rekap selalu memakai PPN)', async () => {
    const r = await one<{ ppn_aktif: boolean; ppn_persen: string }>(db.admin('select ppn_aktif, ppn_persen::text as ppn_persen from rab_pengaturan where proyek_id = $1', [p1]))
    expect(r).toEqual({ ppn_aktif: true, ppn_persen: '11.00' })
  })

  test('setelah RAB disahkan PPN tidak bisa diubah', async () => {
    await db.sebagai(haidar, 'select sahkan_rab($1)', [p1])
    expect(await ubahPpn(haidar)).toHaveLength(0)
  })

  test('pengawas tidak bisa mengubah PPN', async () => {
    expect(await ubahPpn(budi)).toHaveLength(0)
  })
})

describe('PPN selalu dihitung (masukan tim)', () => {
  test('pengaturan RAB baru: PPN aktif secara bawaan', async () => {
    await db.admin(`insert into rab_pengaturan (proyek_id, daerah, tahun) values ($1, 'Wonogiri', 2026)`, [p2])
    const r = await one<{ ppn_aktif: boolean }>(db.admin('select ppn_aktif from rab_pengaturan where proyek_id = $1', [p2]))
    expect(r.ppn_aktif).toBe(true)
  })
})
