// @vitest-environment node
// Rantai PBJ per pembelian: perencanaan → pembandingan → negosiasi → pemesanan → pemeriksaan → BAST → bukti bayar.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, tl: string, admin: string, pengawas: string, luar: string, p: string, trx: string
const one = async <T>(x: Promise<Record<string, unknown>[]>) => (await x)[0] as T
const paket = (id: string, ext: Record<string, unknown> = {}) => JSON.stringify({
  id, proyek_id: p, kategori: 'Semen', tanggal_perencanaan: '2026-08-04', spesifikasi: 'PCC 50 kg', waktu_serah: '2026-08-06',
  lokasi_serah: 'SDN', alokasi: 5_400_000, persyaratan: 'a. Identitas penyedia', ...ext,
  penyedia: [
    { id: 'aaaaaaaa-0000-0000-0000-000000000001', urutan: 1, nama: 'TB. Agung', alamat: 'Desa Maju', estimasi_kirim: '1 hari' },
    { id: 'aaaaaaaa-0000-0000-0000-000000000002', urutan: 2, nama: 'TB. Jaya', alamat: 'Desa Baru', estimasi_kirim: '1 hari' },
  ],
  item: [{ id: 'bbbbbbbb-0000-0000-0000-000000000001', urutan: 1, nama: 'Semen PCC', satuan: 'zak', jumlah: 100, spesifikasi: '50 kg',
    harga: [{ penyedia_id: 'aaaaaaaa-0000-0000-0000-000000000001', harga: 54_000, harga_nego: 53_000 },
            { penyedia_id: 'aaaaaaaa-0000-0000-0000-000000000002', harga: 55_000 }] }],
})

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  luar = await db.buatPengguna({ kantor, nama: 'Luar' })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'admin'), ($1, $3, 'pengawas')`, [p, admin, pengawas])
  trx = (await one<{ id: string }>(db.admin(`insert into transaksi (proyek_id, tanggal, uraian, jenis, kas, kategori, nominal) values ($1, '2026-08-07', 'Semen', 'keluar', 'bank', 'bahan', 5300000) returning id`, [p]))).id
  expect(tl).toBeTruthy()
}, 30_000)

const ID = 'cccccccc-0000-0000-0000-000000000001'

test('Admin menyimpan paket PBJ lengkap (penyedia, barang, harga) dalam satu panggilan; simpan ulang mengganti isinya', async () => {
  await db.sebagai(admin, `select simpan_pbj($1)`, [paket(ID, { penyedia_terpilih: 'aaaaaaaa-0000-0000-0000-000000000001', transaksi_id: trx })])
  expect(await db.admin(`select count(*)::int n from pbj_penyedia where pbj_id = $1`, [ID])).toEqual([{ n: 2 }])
  expect(await db.admin(`select harga, harga_nego from pbj_harga where pbj_id = $1 order by harga`, [ID]))
    .toEqual([{ harga: 54000, harga_nego: 53000 }, { harga: 55000, harga_nego: null }])
  expect(await db.admin(`select penyedia_terpilih, transaksi_id from pbj where id = $1`, [ID]))
    .toEqual([{ penyedia_terpilih: 'aaaaaaaa-0000-0000-0000-000000000001', transaksi_id: trx }])
  // simpan ulang dengan satu penyedia saja: penyedia kedua & harganya hilang, terpilih tetap
  const x = JSON.parse(paket(ID, { penyedia_terpilih: 'aaaaaaaa-0000-0000-0000-000000000001' }))
  x.penyedia = x.penyedia.slice(0, 1); x.item[0].harga = x.item[0].harga.slice(0, 1)
  await db.sebagai(admin, `select simpan_pbj($1)`, [JSON.stringify(x)])
  expect(await db.admin(`select count(*)::int n from pbj_harga where pbj_id = $1`, [ID])).toEqual([{ n: 1 }])
})

test('Pengawas hanya membaca; bukan anggota tidak melihat apa pun', async () => {
  await db.sebagai(admin, `select simpan_pbj($1)`, [paket(ID)])
  expect(await db.sebagai(pengawas, `select kategori from pbj`)).toEqual([{ kategori: 'Semen' }])
  await expect(db.sebagai(pengawas, `select simpan_pbj($1)`, [paket('cccccccc-0000-0000-0000-000000000002')])).rejects.toThrow()
  expect(await db.sebagai(luar, `select id from pbj union all select id from pbj_item`)).toEqual([])
})

test('penyedia terpilih harus penyedia paket itu sendiri; transaksi dihapus melepas tautan bukti bayar', async () => {
  await expect(db.sebagai(admin, `select simpan_pbj($1)`, [paket(ID, { penyedia_terpilih: 'aaaaaaaa-0000-0000-0000-000000000009' })])).rejects.toThrow()
  await db.sebagai(admin, `select simpan_pbj($1)`, [paket(ID, { transaksi_id: trx })])
  await db.admin(`delete from transaksi where id = $1`, [trx])
  expect(await db.admin(`select transaksi_id, proyek_id is not null as ada from pbj where id = $1`, [ID])).toEqual([{ transaksi_id: null, ada: true }])
})
