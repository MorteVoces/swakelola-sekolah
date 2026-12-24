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

test('merapikan material: perencana mengubah kategori, menggabungkan lewat impor_ahsp, lalu menghapus; yang dipakai tidak bisa dihapus', async () => {
  await imporSd([...SD, { kode: 'M.02', nama: 'Semen PC', jenis: 'bahan', satuan: 'kg', harga: 1500 }])
  await imporAhsp([{ kode: 'A.1', uraian: 'Plester', satuan: 'm2', overhead_persen: 10, komponen: [{ kode_sumber_daya: 'M.02', koefisien: '10' }, { kode_sumber_daya: 'L.01', koefisien: '0.1' }] }])
  const id = async (kode: string) => (await one<{ id: string }>(db.admin(`select id from sumber_daya where kode = $1`, [kode]))).id
  const [semen, pc, pekerja] = [await id('M.01'), await id('M.02'), await id('L.01')]
  expect(await db.sebagai(perencana, `update sumber_daya set kategori = 'Semen dan agregat' where id = $1 returning kategori`, [pc])).toEqual([{ kategori: 'Semen dan agregat' }])
  await expect(db.sebagai(perencana, `delete from sumber_daya where id = $1`, [pc])).rejects.toThrow()
  await imporAhsp([{ kode: 'A.1', uraian: 'Plester', satuan: 'm2', komponen: [{ sumber_daya_id: semen, koefisien: '10' }, { sumber_daya_id: pekerja, koefisien: '0.1' }] }])
  expect(await db.sebagai(perencana, `delete from sumber_daya where id = $1 returning kode`, [pc])).toEqual([{ kode: 'M.02' }])
  expect(await db.admin(`select s.kode, a.overhead_persen::text o from ahsp_komponen k join sumber_daya s on s.id = k.sumber_daya_id join ahsp a on a.id = k.ahsp_id order by 1`)).toEqual([{ kode: 'L.01', o: '10.00' }, { kode: 'M.01', o: '10.00' }])
  const pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'pengawas')`, [p, pengawas])
  expect(await db.sebagai(pengawas, `update sumber_daya set kategori = 'X' returning id`)).toEqual([])
  expect(await db.sebagai(pengawas, `delete from sumber_daya where id = $1 returning id`, [semen])).toEqual([])
})
