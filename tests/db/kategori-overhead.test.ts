// @vitest-environment node
// Tahap 2: kategori material/upah dan overhead + profit (maks 10%) per AHSP, dibekukan saat RAB disahkan.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, perencana: string, p: string
const one = async <T>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T
const custom = `(select id from pustaka where jenis = 'custom')`

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  perencana = await db.buatPengguna({ kantor, nama: 'Haidar' })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'perencana')`, [p, perencana])
}, 30_000)

const SD = [
  { kode: 'M.01', nama: 'Semen', jenis: 'bahan', satuan: 'kg', harga: 1300, kategori: 'Agregat & perekat' },
  { kode: 'L.01', nama: 'Pekerja', jenis: 'upah', satuan: 'OH', harga: 100000 },
]
const imporSd = (d: unknown[]) => db.sebagai(perencana, `select impor_sumber_daya($1, 'Bogor', 2026, ${custom})`, [JSON.stringify(d)])
const imporAhsp = (d: unknown[]) => db.sebagai(perencana, `select impor_ahsp($1::jsonb, ${custom})`, [JSON.stringify(d)])

test('kategori tersimpan; impor ulang tanpa kategori tidak menghapusnya', async () => {
  await imporSd(SD)
  expect(await db.admin(`select kode, kategori from sumber_daya order by kode`)).toEqual([{ kode: 'L.01', kategori: null }, { kode: 'M.01', kategori: 'Agregat & perekat' }])
  await imporSd([{ ...SD[0], kategori: undefined, harga: 1400 }])
  expect(await db.admin(`select kategori from sumber_daya where kode = 'M.01'`)).toEqual([{ kategori: 'Agregat & perekat' }])
})

test('overhead + profit per AHSP 0–10%; impor tanpa O&P mempertahankan nilai lama', async () => {
  await imporSd(SD)
  const ahsp = (op?: number) => ({ kode: 'A.1', uraian: 'Plester', satuan: 'm2', ...(op === undefined ? {} : { overhead_persen: op }),
    komponen: [{ kode_sumber_daya: 'M.01', koefisien: '10' }, { kode_sumber_daya: 'L.01', koefisien: '0.1' }] })
  await imporAhsp([ahsp(10)])
  expect(await db.admin(`select overhead_persen::text o from ahsp`)).toEqual([{ o: '10.00' }])
  await imporAhsp([ahsp()])
  expect(await db.admin(`select overhead_persen::text o from ahsp`)).toEqual([{ o: '10.00' }])
  await expect(imporAhsp([ahsp(12)])).rejects.toThrow()
})

test('saat RAB disahkan, O&P item dibekukan; perubahan AHSP sesudahnya tidak mengubah RAB sah', async () => {
  await imporSd(SD)
  await imporAhsp([{ kode: 'A.1', uraian: 'Plester', satuan: 'm2', overhead_persen: 10, komponen: [{ kode_sumber_daya: 'M.01', koefisien: '10' }] }])
  await db.admin(`insert into rab_pengaturan (proyek_id, daerah, tahun) values ($1, 'Bogor', 2026)`, [p])
  const m = (await one<{ id: string }>(db.admin(`insert into rab_menu (proyek_id, urutan, kategori, nama) values ($1, 1, 'rehabilitasi', 'Kelas') returning id`, [p]))).id
  await db.admin(`insert into rab_item (proyek_id, menu_id, urutan, ahsp_id, uraian, satuan, volume) values ($1, $2, 1, (select id from ahsp), 'Plester', 'm2', 5)`, [p, m])
  await db.sebagai(perencana, 'select sahkan_rab($1, $2)', [p, 71500])
  expect(await db.admin(`select overhead_persen::text o from rab_item`)).toEqual([{ o: '10.00' }])
  await db.admin(`update ahsp set overhead_persen = 5`)
  expect(await db.admin(`select overhead_persen::text o from rab_item`)).toEqual([{ o: '10.00' }])
})
