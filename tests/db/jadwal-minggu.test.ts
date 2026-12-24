// @vitest-environment node
import { beforeEach, describe, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db
let kantorA: string
let perencana: string, pengawas: string, tl: string
let p1: string, menu1: string, item1: string, item2: string

const one = async <T = Record<string, unknown>>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T
const tugaskan = (p: string, u: string, j: string) =>
  db.admin('insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, $3)', [p, u, j])

beforeEach(async () => {
  db = await buatDb()
  kantorA = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  perencana = await db.buatPengguna({ kantor: kantorA, nama: 'Rani' })
  pengawas = await db.buatPengguna({ kantor: kantorA, nama: 'Budi' })
  tl = await db.buatPengguna({ kantor: kantorA, nama: 'Rama', teamLeader: true })
  p1 = (await one<{ id: string }>(db.admin(
    `insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan)
     values ($1, 'SDN 1', '20311677', 'SD', 2026, 300000000) returning id`, [kantorA]))).id
  await tugaskan(p1, perencana, 'perencana')
  await tugaskan(p1, pengawas, 'pengawas')
  menu1 = (await one<{ id: string }>(db.admin(
    `insert into rab_menu (proyek_id, urutan, kategori, nama, jumlah, satuan) values ($1, 1, 'rehabilitasi', 'Ruang Kelas', 1, 'Ruang') returning id`, [p1]))).id
  item1 = (await one<{ id: string }>(db.admin(
    `insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 1, 'Bongkar plafon', 'm2', 10, 50000) returning id`, [p1, menu1]))).id
  item2 = (await one<{ id: string }>(db.admin(
    `insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 2, 'Pasang plafon', 'm2', 10, 150000) returning id`, [p1, menu1]))).id
}, 60_000)

const tulisJadwal = (uid: string, item: string, minggu: number[], porsi: number[] | null = null) =>
  db.sebagai(uid,
    `insert into jadwal_item (proyek_id, rab_item_id, minggu_mulai, minggu_selesai, minggu, porsi)
     values ($1, $2, $3, $4, $5, $6)
     on conflict (rab_item_id) do update set minggu = excluded.minggu, porsi = excluded.porsi,
       minggu_mulai = excluded.minggu_mulai, minggu_selesai = excluded.minggu_selesai
     returning rab_item_id`,
    [p1, item, Math.min(...minggu), Math.max(...minggu), minggu, porsi])
const statusJadwal = async () => (await one<{ status_jadwal: string }>(db.admin('select status_jadwal from proyek where id = $1', [p1]))).status_jadwal
const sahkanSemua = async () => {
  await tulisJadwal(perencana, item1, [1, 2])
  await tulisJadwal(perencana, item2, [2, 3, 5], [20, 30, 50])
  await db.admin(`update proyek set status_rab = 'disahkan' where id = $1`, [p1])
  await db.sebagai(perencana, 'select sahkan_jadwal($1)', [p1])
}

describe('jadwal per minggu', () => {
  test('perencana menulis jadwal minggu tidak berurutan dengan porsi saat draf; mulai/selesai mengikuti minggu', async () => {
    expect(await tulisJadwal(perencana, item2, [2, 3, 5], [20, 30, 50])).toHaveLength(1)
    const r = await one(db.admin('select minggu_mulai, minggu_selesai, minggu, porsi::text as porsi from jadwal_item where rab_item_id = $1', [item2]))
    expect(r).toEqual({ minggu_mulai: 2, minggu_selesai: 5, minggu: [2, 3, 5], porsi: '{20,30,50}' })
    expect(await statusJadwal()).toBe('draf')
  })

  test('porsi harus sepanjang minggu dan berjumlah 100', async () => {
    await expect(tulisJadwal(perencana, item2, [2, 3], [50, 30])).rejects.toThrow()
    await expect(tulisJadwal(perencana, item2, [2, 3], [100])).rejects.toThrow()
  })

  test('sahkan kurva S butuh RAB sah dan semua item terjadwal', async () => {
    await tulisJadwal(perencana, item1, [1, 2])
    await expect(db.sebagai(perencana, 'select sahkan_jadwal($1)', [p1])).rejects.toThrow(/RAB/)
    await db.admin(`update proyek set status_rab = 'disahkan' where id = $1`, [p1])
    await expect(db.sebagai(perencana, 'select sahkan_jadwal($1)', [p1])).rejects.toThrow(/belum dijadwalkan/)
    await tulisJadwal(perencana, item2, [3])
    await expect(db.sebagai(pengawas, 'select sahkan_jadwal($1)', [p1])).rejects.toThrow()
    await db.sebagai(perencana, 'select sahkan_jadwal($1)', [p1])
    expect(await statusJadwal()).toBe('disahkan')
  })

  test('setelah sah perencana tidak bisa menambah, mengubah, atau menghapus jadwal', async () => {
    await sahkanSemua()
    await expect(tulisJadwal(perencana, item1, [4])).rejects.toThrow()
    expect(await db.sebagai(perencana, 'update jadwal_item set minggu = $2 where rab_item_id = $1 returning rab_item_id', [item1, [4]])).toHaveLength(0)
    expect(await db.sebagai(perencana, 'delete from jadwal_item where rab_item_id = $1 returning rab_item_id', [item1])).toHaveLength(0)
  })

  test('pengawas tidak bisa menulis jadwal langsung', async () => {
    await expect(tulisJadwal(pengawas, item1, [1])).rejects.toThrow()
  })

  test('status kurva S tidak bisa diubah lewat update proyek', async () => {
    await expect(db.sebagai(perencana, `update proyek set status_jadwal = 'disahkan' where id = $1`, [p1])).rejects.toThrow()
  })
})

describe('revisi jadwal', () => {
  const isi = (minggu: number[]) => JSON.stringify([{ rab_item_id: item1, minggu, porsi: null }, { rab_item_id: item2, minggu: [6], porsi: null }])
  const ajukan = (uid: string, status = 'usulan', m = [3, 4]) =>
    db.sebagai(uid, `insert into jadwal_revisi (proyek_id, alasan, isi, status) values ($1, 'Hujan dua minggu', $2::jsonb, $3) returning id, nomor`, [p1, isi(m), status])

  test('pengawas mengajukan revisi berstatus usulan dengan nomor urut; status lain ditolak', async () => {
    await sahkanSemua()
    const r1 = await one<{ id: string; nomor: number }>(ajukan(pengawas))
    const r2 = await one<{ id: string; nomor: number }>(ajukan(pengawas))
    expect([r1.nomor, r2.nomor]).toEqual([1, 2])
    await expect(ajukan(pengawas, 'disetujui')).rejects.toThrow()
    await expect(ajukan(perencana)).rejects.toThrow()
    await expect(db.sebagai(pengawas, `insert into jadwal_revisi (proyek_id, alasan, isi) values ($1, '  ', '[]'::jsonb)`, [p1])).rejects.toThrow()
  })

  test('revisi hanya bisa diajukan setelah kurva S disahkan', async () => {
    await expect(ajukan(pengawas)).rejects.toThrow()
  })

  test('TL menyetujui revisi: jadwal diganti, jadwal lama disimpan di "sebelum"; pengawas tidak bisa menyetujui', async () => {
    await sahkanSemua()
    const r = await one<{ id: string }>(ajukan(pengawas))
    await expect(db.sebagai(pengawas, 'select setujui_revisi_jadwal($1)', [r.id])).rejects.toThrow()
    await db.sebagai(tl, 'select setujui_revisi_jadwal($1)', [r.id])
    const j = await db.admin('select rab_item_id, minggu_mulai, minggu_selesai, minggu from jadwal_item where proyek_id = $1 order by minggu_mulai', [p1])
    expect(j).toEqual([
      { rab_item_id: item1, minggu_mulai: 3, minggu_selesai: 4, minggu: [3, 4] },
      { rab_item_id: item2, minggu_mulai: 6, minggu_selesai: 6, minggu: [6] },
    ])
    const v = await one<{ status: string; sebelum: { rab_item_id: string; minggu: number[] }[]; diputus_oleh: string }>(
      db.admin('select status, sebelum, diputus_oleh from jadwal_revisi where id = $1', [r.id]))
    expect(v.status).toBe('disetujui')
    expect(v.diputus_oleh).toBe(tl)
    expect(v.sebelum.find((x) => x.rab_item_id === item2)?.minggu).toEqual([2, 3, 5])
    expect(await statusJadwal()).toBe('disahkan')
    await expect(db.sebagai(tl, 'select setujui_revisi_jadwal($1)', [r.id])).rejects.toThrow(/usulan/)
  })

  test('TL menolak revisi; jadwal tetap', async () => {
    await sahkanSemua()
    const r = await one<{ id: string }>(ajukan(pengawas))
    await expect(db.sebagai(pengawas, 'select tolak_revisi_jadwal($1)', [r.id])).rejects.toThrow()
    await db.sebagai(tl, 'select tolak_revisi_jadwal($1)', [r.id])
    expect((await one<{ status: string }>(db.admin('select status from jadwal_revisi where id = $1', [r.id]))).status).toBe('ditolak')
    expect((await one<{ minggu: number[] }>(db.admin('select minggu from jadwal_item where rab_item_id = $1', [item1]))).minggu).toEqual([1, 2])
  })

  test('revisi tidak bisa diubah langsung', async () => {
    await sahkanSemua()
    const r = await one<{ id: string }>(ajukan(pengawas))
    await expect(db.sebagai(tl, `update jadwal_revisi set status = 'disetujui' where id = $1`, [r.id])).rejects.toThrow()
  })

  test('setelah lapangan mulai, buka kunci kurva S hanya oleh TL', async () => {
    await sahkanSemua()
    await db.admin(`insert into laporan_harian (proyek_id, tanggal) values ($1, '2026-08-03')`, [p1])
    await expect(db.sebagai(perencana, 'select buka_kunci_jadwal($1)', [p1])).rejects.toThrow()
    await db.sebagai(tl, 'select buka_kunci_jadwal($1)', [p1])
    expect(await statusJadwal()).toBe('draf')
    expect(await tulisJadwal(perencana, item1, [7])).toHaveLength(1)
  })
})

describe('celah revisi jadwal (review)', () => {
  const isi = (minggu: unknown) => JSON.stringify([{ rab_item_id: item1, minggu, porsi: null }, { rab_item_id: item2, minggu: [6], porsi: null }])
  const ajukan = (uid: string, m: unknown = [3, 4]) =>
    db.sebagai(uid, `insert into jadwal_revisi (proyek_id, alasan, isi) values ($1, 'Hujan', $2::jsonb) returning id`, [p1, isi(m)])

  test('revisi lama tidak bisa disetujui saat kurva S sedang dibuka (tidak menimpa draf perencana)', async () => {
    await sahkanSemua()
    const r = await one<{ id: string }>(ajukan(pengawas))
    await db.sebagai(tl, 'select buka_kunci_jadwal($1)', [p1])
    await expect(db.sebagai(tl, 'select setujui_revisi_jadwal($1)', [r.id])).rejects.toThrow(/dibuka/)
  })

  test('isi revisi wajib berisi minggu yang sah untuk tiap item', async () => {
    await sahkanSemua()
    await expect(ajukan(pengawas, null)).rejects.toThrow()
    await expect(ajukan(pengawas, [])).rejects.toThrow()
    await expect(ajukan(pengawas, [0, 61])).rejects.toThrow()
  })

  test('pengawas bisa menarik usulannya sendiri; orang lain tidak', async () => {
    await sahkanSemua()
    const r = await one<{ id: string }>(ajukan(pengawas))
    await expect(db.sebagai(perencana, 'select tarik_revisi_jadwal($1)', [r.id])).rejects.toThrow()
    await expect(db.sebagai(tl, 'select tarik_revisi_jadwal($1)', [r.id])).rejects.toThrow()
    await db.sebagai(pengawas, 'select tarik_revisi_jadwal($1)', [r.id])
    expect((await one<{ status: string }>(db.admin('select status from jadwal_revisi where id = $1', [r.id]))).status).toBe('ditarik')
    await expect(db.sebagai(tl, 'select setujui_revisi_jadwal($1)', [r.id])).rejects.toThrow(/usulan/)
  })

  test('item RAB yang ada di kurva S sah tidak bisa dihapus walau RAB dibuka TL setelah lapangan mulai; jadwalnya tetap', async () => {
    await sahkanSemua()
    await db.admin(`insert into laporan_harian (proyek_id, tanggal) values ($1, '2026-08-03')`, [p1])
    await db.sebagai(tl, 'select buka_kembali_rab($1)', [p1])
    await expect(db.sebagai(tl, 'delete from rab_item where id = $1 returning id', [item1])).rejects.toThrow(/kurva S/)
    expect(await db.admin('select 1 from jadwal_item where rab_item_id = $1', [item1])).toHaveLength(1)
  })

  test('menghapus proyek beserta kurva S yang sah tetap bisa', async () => {
    await sahkanSemua()
    await db.admin('delete from proyek where id = $1', [p1])
    expect(await db.admin('select 1 from jadwal_item where proyek_id = $1', [p1])).toHaveLength(0)
  })
})
