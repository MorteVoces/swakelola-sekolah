// @vitest-environment node
// Kategori dan jenjang baru, TKDN dari sumber daya sampai dibekukan, dan harga ketik khusus pekerjaan lumpsum.
import { beforeEach, expect, test } from 'vitest'
import { randomUUID } from 'node:crypto'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, tl: string, p: string, menu: string, bata: string
const id1 = async (q: Promise<Record<string, unknown>[]>) => (await q)[0].id as string
const simpan = (data: object) => db.sebagai(tl, 'select simpan_lembar_rab($1, $2)', [p, JSON.stringify(data)])
const item = (x: object) => ({ id: randomUUID(), baru: true, menu_id: menu, urutan: 2, uraian: 'Papan proyek', satuan: 'Ls', volume: '1', ahsp_id: null, harga_manual: 450000, ...x })

beforeEach(async () => {
  db = await buatDb()
  kantor = await id1(db.admin(`insert into kantor (nama) values ('A') returning id`))
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  p = await id1(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SMA X', '20311677', 'SMA', 2026, 0) returning id`, [kantor]))
  await db.admin(`insert into rab_pengaturan (proyek_id, daerah, tahun) values ($1, 'Bogor', 2026)`, [p])
  const pustaka = await id1(db.admin(`insert into pustaka (kantor_id, nama, jenis) values ($1, 'Resmi', 'acuan') returning id`, [kantor]))
  const impor = (x: object) => db.sebagai(tl, 'select impor_sumber_daya($1, $2, $3, $4)', [JSON.stringify([{ kode: 'M.01', nama: 'Bata', jenis: 'bahan', satuan: 'bh', harga: 1000, ...x }]), 'Bogor', 2026, pustaka])
  await impor({ tkdn_persen: 80.5 })
  await impor({ harga: 1200 })
  bata = await id1(db.admin(`insert into ahsp (kantor_id, pustaka_id, kode, uraian, satuan) values ($1, $2, 'A.1', 'Bata', 'm2') returning id`, [kantor, pustaka]))
  await db.admin(`insert into ahsp_komponen (ahsp_id, sumber_daya_id, koefisien) select $1, id, 2 from sumber_daya`, [bata])
  menu = randomUUID()
  await simpan({
    menu: [{ id: menu, baru: true, urutan: 1, kategori: 'management', nama: 'Management', jumlah: 1, satuan: 'Ls' }],
    item: [item({ urutan: 1, uraian: 'Bata', satuan: 'm2', ahsp_id: bata, harga_manual: null })],
  })
}, 60_000)

test('jenjang SMP dan SMA serta kategori Sanitasi diterima; yang tidak dikenal ditolak', async () => {
  await db.admin(`update proyek set jenjang = 'SMP'`)
  await expect(db.admin(`update proyek set jenjang = 'SMK'`)).rejects.toThrow(/jenjang/)
  await simpan({ menu: [{ id: menu, kategori: 'sanitasi' }] })
  await expect(simpan({ menu: [{ id: menu, kategori: 'lain' }] })).rejects.toThrow(/kategori/)
})

test('impor tanpa TKDN mempertahankan persen lama; TKDN mati bawaannya', async () => {
  expect((await db.admin('select tkdn_persen::text t from sumber_daya'))[0].t).toBe('80.50')
  expect((await db.sebagai(tl, 'select tkdn_persen::text t, harga::int h from v_rab_komponen'))[0]).toEqual({ t: '80.50', h: 1200 })
  expect((await db.admin('select tkdn_aktif a from rab_pengaturan'))[0].a).toBe(false)
  await expect(db.admin('update sumber_daya set tkdn_persen = 101')).rejects.toThrow(/tkdn/)
})

test('lumpsum berharga boleh diminta dicek; satuan lain tanpa analisa dan lumpsum tanpa harga ditolak', async () => {
  const ls = item({ tkdn_persen: 40 })
  await simpan({ item: [ls] })
  expect((await db.admin(`select tkdn_persen::text t from rab_item where satuan = 'Ls'`))[0].t).toBe('40.00')
  const ajukan = () => db.sebagai(tl, 'select ajukan_rab($1, 1000)', [p])
  await simpan({ item: [{ id: ls.id, harga_manual: 0 }] })
  await expect(ajukan()).rejects.toThrow(/1 pekerjaan belum punya analisa/)
  await simpan({ item: [{ id: ls.id, harga_manual: 5, satuan: 'm2' }] })
  await expect(ajukan()).rejects.toThrow(/belum punya analisa/)
  await simpan({ item: [{ id: ls.id, satuan: 'Paket', tkdn_persen: null }] })
  await ajukan()
})

test('kunci membekukan TKDN; perubahan di pustaka sesudahnya tidak ikut', async () => {
  await db.sebagai(tl, 'select sahkan_rab($1, 1000)', [p])
  await db.admin('update sumber_daya set tkdn_persen = 10')
  expect((await db.sebagai(tl, 'select tkdn_persen::text t, sumber from v_rab_komponen'))[0]).toEqual({ t: '80.50', sumber: 'beku' })
})
