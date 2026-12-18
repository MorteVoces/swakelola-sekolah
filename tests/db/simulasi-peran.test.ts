// @vitest-environment node
// Simulasi hak antarperan di database: perencana menyusun & mengesahkan, pengawas melapor & mengusulkan,
// Team Leader memutus. Setiap langkah di luar haknya harus ditolak oleh RLS/RPC.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db
let perencana: string, pengawas: string, tl: string
let p1: string, item1: string

const one = async <T = Record<string, unknown>>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T

beforeEach(async () => {
  db = await buatDb()
  const kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  perencana = await db.buatPengguna({ kantor, nama: 'Rani Perencana' })
  pengawas = await db.buatPengguna({ kantor, nama: 'Budi Pengawas' })
  tl = await db.buatPengguna({ kantor, nama: 'Rama TL', teamLeader: true })
  p1 = (await one<{ id: string }>(db.admin(
    `insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan, tanggal_mulai, durasi_hari)
     values ($1, 'SDN Simulasi', '20311677', 'SD', 2026, 300000000, '2026-08-03', 84) returning id`, [kantor]))).id
  for (const [u, j] of [[perencana, 'perencana'], [pengawas, 'pengawas']]) {
    await db.admin('insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, $3)', [p1, u, j])
  }
  await db.admin(`insert into rab_pengaturan (proyek_id, daerah, tahun) values ($1, 'Kota Bogor', 2026)`, [p1])
}, 60_000)

test('alur peran: perencana menyusun & mengesahkan, pengawas melapor & mengusulkan, TL memutus', async () => {
  // Perencana menyusun RAB (lumpsum supaya tidak butuh pustaka)
  const menu = (await one<{ id: string }>(db.sebagai(perencana,
    `insert into rab_menu (proyek_id, urutan, kategori, nama, jumlah, satuan) values ($1, 1, 'rehabilitasi', 'Ruang Kelas 1', 1, 'Ruang') returning id`, [p1]))).id
  item1 = (await one<{ id: string }>(db.sebagai(perencana,
    `insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 1, 'Pasang plafon', 'm2', 20, 150000) returning id`, [p1, menu]))).id
  // Pengawas tidak bisa menyentuh RAB maupun jadwal
  expect(await db.sebagai(pengawas, 'update rab_item set volume = 25 where id = $1 returning id', [item1])).toHaveLength(0)
  await expect(db.sebagai(pengawas, `insert into jadwal_item (proyek_id, rab_item_id, minggu_mulai, minggu_selesai, minggu) values ($1, $2, 1, 2, '{1,2}')`, [p1, item1])).rejects.toThrow()

  // Sahkan RAB lalu kurva S
  await db.sebagai(perencana, 'select sahkan_rab($1)', [p1])
  expect(await db.sebagai(perencana, 'update rab_item set volume = 25 where id = $1 returning id', [item1])).toHaveLength(0)
  await db.sebagai(perencana, `insert into jadwal_item (proyek_id, rab_item_id, minggu_mulai, minggu_selesai, minggu) values ($1, $2, 1, 2, '{2,3}')`, [p1, item1])
  await db.sebagai(perencana, 'select sahkan_jadwal($1)', [p1])
  expect(await db.sebagai(perencana, `update jadwal_item set minggu = '{5}' where rab_item_id = $1 returning rab_item_id`, [item1])).toHaveLength(0)

  // Pengawas melapor harian (lewat RPC yang sama dipakai aplikasi)
  const lap = '11111111-1111-4111-8111-111111111111'
  await db.sebagai(pengawas, 'select simpan_harian($1::jsonb)', [JSON.stringify({
    id: lap, proyek_id: p1, tanggal: '2026-08-11', cuaca_pagi: 'cerah', cuaca_siang: 'cerah', cuaca_sore: 'cerah', catatan: '', kendala: '',
    tenaga: [{ jenis: 'pekerja', jumlah: 4 }], alat: [], material: [], kegiatan: [{ rab_item_id: item1, volume: '6' }],
  })])
  expect((await one<{ n: string }>(db.admin('select sum(volume)::text as n from harian_kegiatan where rab_item_id = $1', [item1]))).n).toBe('6.0000')

  // Pengawas mengusulkan CCO; hanya TL yang bisa menyetujui
  const cco = (await one<{ id: string }>(db.sebagai(pengawas, `insert into cco (proyek_id, tanggal, alasan) values ($1, '2026-08-20', 'Volume plafon bertambah') returning id`, [p1]))).id
  expect(await db.sebagai(pengawas, `update cco set status = 'disetujui' where id = $1 returning id`, [cco]).catch(() => [])).toHaveLength(0)
  expect(await db.sebagai(tl, `update cco set status = 'disetujui' where id = $1 returning id`, [cco])).toHaveLength(1)

  // Pengawas mengusulkan revisi jadwal; perencana tidak bisa, TL memutus
  await expect(db.sebagai(perencana, `insert into jadwal_revisi (proyek_id, alasan, isi) values ($1, 'Geser', '[]'::jsonb)`, [p1])).rejects.toThrow()
  const rev = (await one<{ id: string }>(db.sebagai(pengawas,
    `insert into jadwal_revisi (proyek_id, alasan, isi) values ($1, 'Hujan', $2::jsonb) returning id`,
    [p1, JSON.stringify([{ rab_item_id: item1, minggu: [3, 4], porsi: null }])]))).id
  await expect(db.sebagai(perencana, 'select setujui_revisi_jadwal($1)', [rev])).rejects.toThrow()
  await db.sebagai(tl, 'select setujui_revisi_jadwal($1)', [rev])
  expect((await one<{ minggu: number[] }>(db.admin('select minggu from jadwal_item where rab_item_id = $1', [item1]))).minggu).toEqual([3, 4])
})
