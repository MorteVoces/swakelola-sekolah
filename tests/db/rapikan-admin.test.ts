// @vitest-environment node
// Tutup buku, nomor bukti unik, upah & transport lewat buku kas, NTPN, dan berkas nota (migrasi 20270102000001).
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, admin: string, tl: string, pengawas: string, p: string
const one = async <T>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T
const ID = (n: number) => `33333333-3333-4333-8333-${String(n).padStart(12, '0')}`
const simpan = (n: number, o: Record<string, unknown> = {}, uid = admin) => db.sebagai(uid, `select simpan_transaksi($1)`, [JSON.stringify({
  id: ID(n), proyek_id: p, tanggal: '2026-08-06', uraian: `Belanja ${n}`, jenis: 'keluar', kas: 'tunai', kategori: 'bahan', nominal: 1_000_000, penerima: 'TB Maju',
  nomor_bukti: `BNU ${n}/REVIT/VIII/2026`, pajak: [], ...o,
})])
const tutup = (bulan: string, uid = admin) => db.sebagai(uid, `select tutup_buku($1, $2)`, [p, `${bulan}-01`])
const buka = (bulan: string, uid = tl) => db.sebagai(uid, `select buka_buku($1, $2)`, [p, `${bulan}-01`])

beforeEach(async () => {
  db = await buatDb()
  const kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 300000000) returning id`, [kantor]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'admin'), ($1, $3, 'pengawas')`, [p, admin, pengawas])
}, 30_000)

test('tutup buku mengunci transaksi bulan itu dan sebelumnya; bulan sesudahnya tetap jalan', async () => {
  await simpan(1, { tanggal: '2026-07-10' })
  await simpan(2)
  await tutup('2026-08')
  expect(await db.admin(`select bulan::text b from tutup_buku order by 1`)).toEqual([{ b: '2026-07-01' }, { b: '2026-08-01' }])
  await expect(simpan(2, { nominal: 5 })).rejects.toThrow(/sudah ditutup/)
  await expect(simpan(3, { tanggal: '2026-07-20' })).rejects.toThrow(/sudah ditutup/)
  await expect(simpan(2, { tanggal: '2026-09-01' })).rejects.toThrow(/sudah ditutup/)
  await expect(db.sebagai(tl, `delete from transaksi where id = $1`, [ID(1)])).rejects.toThrow(/sudah ditutup/)
  await simpan(2) // isi sama: kirim ulang tidak dianggap perubahan
  await simpan(4, { tanggal: '2026-09-01' })
  await expect(simpan(4, { tanggal: '2026-08-31' })).rejects.toThrow(/sudah ditutup/)
})

test('pajak bulan tertutup: nominal terkunci, setoran di bulan berikutnya dan NTPN tetap bisa diisi', async () => {
  const pph = { jenis: 'pph22', nominal: 15_000 }
  await simpan(1, { pajak: [pph] })
  await tutup('2026-08')
  await expect(simpan(1, { pajak: [{ ...pph, nominal: 20_000 }] })).rejects.toThrow(/sudah ditutup/)
  await expect(simpan(1, { pajak: [] })).rejects.toThrow(/sudah ditutup/)
  await expect(simpan(1, { pajak: [{ ...pph, disetor_pada: '2026-08-30' }] })).rejects.toThrow(/sudah ditutup/)
  await simpan(1, { pajak: [{ ...pph, disetor_pada: '2026-09-05', ntpn: 'A1B2' }] })
  await simpan(1, { pajak: [{ ...pph, disetor_pada: '2026-09-05' }] }) // tanpa kunci ntpn: isi lama tidak hilang
  expect(await db.admin(`select ntpn, disetor_pada::text d from transaksi_pajak`)).toEqual([{ ntpn: 'A1B2', d: '2026-09-05' }])
  await tutup('2026-09')
  await expect(simpan(1, { pajak: [{ ...pph, disetor_pada: null }] })).rejects.toThrow(/sudah ditutup/)
  await db.sebagai(admin, `update transaksi_pajak set ntpn = 'Z9'`)
})

test('menutup: Admin atau TL, bulan yang sudah selesai saja; membuka: hanya TL, dari bulan terakhir', async () => {
  await simpan(1, { tanggal: '2026-07-10' })
  await expect(tutup('2026-08', pengawas)).rejects.toThrow(/Hanya Admin/)
  await expect(tutup('2099-01')).rejects.toThrow(/belum selesai/)
  await tutup('2026-08')
  await expect(buka('2026-08', admin)).rejects.toThrow(/Hanya Team Leader/)
  await expect(buka('2026-07')).rejects.toThrow(/bulan sesudahnya/)
  await expect(db.sebagai(admin, `delete from tutup_buku`)).rejects.toThrow(/permission denied/)
  await buka('2026-08')
  await simpan(2)
  await expect(simpan(1, { tanggal: '2026-07-11' })).rejects.toThrow(/sudah ditutup/)
  expect((await one<{ n: number }>(db.admin(`select count(*)::int n from riwayat where tabel = 'tutup_buku'`))).n).toBe(3)
  await db.sebagai(tl, `delete from proyek where id = $1`, [p]) // hapus proyek tetap bisa walau bukunya ditutup
})

test('nomor bukti pengeluaran tidak boleh dobel; nomor dobel lama tetap bisa diedit; penomoran ulang serempak boleh bertukar', async () => {
  await simpan(1); await simpan(2)
  await expect(simpan(3, { nomor_bukti: ' bnu 1/REVIT/VIII/2026 ' })).rejects.toThrow(/sudah dipakai untuk "Belanja 1"/)
  await simpan(4, { jenis: 'masuk', kategori: 'dana_masuk', nomor_bukti: 'BNU 1/REVIT/VIII/2026' })
  const nomor = (n: number, x: string) => ({ id: ID(n), nomor: x })
  await db.sebagai(admin, `select atur_nomor_bukti($1, $2)`, [p, JSON.stringify([nomor(1, 'BNU 2/REVIT/VIII/2026'), nomor(2, 'BNU 1/REVIT/VIII/2026')])])
  expect(await db.admin(`select nomor_bukti from transaksi where jenis = 'keluar' order by uraian`)).toEqual([{ nomor_bukti: 'BNU 2/REVIT/VIII/2026' }, { nomor_bukti: 'BNU 1/REVIT/VIII/2026' }])
  await expect(db.sebagai(admin, `select atur_nomor_bukti($1, $2)`, [p, JSON.stringify([nomor(1, 'X'), nomor(2, 'X')])])).rejects.toThrow(/sudah dipakai/)
  await db.admin(`update transaksi set nomor_bukti = 'SAMA' where jenis = 'keluar'`)
  await simpan(1, { nomor_bukti: 'SAMA', uraian: 'Diperbaiki' })
})

const pekerja = async (nama: string, upah: number) => (await one<{ id: string }>(db.sebagai(admin, `insert into pekerja (proyek_id, nama, jenis, upah_harian) values ($1, $2, 'tukang', $3) returning id`, [p, nama, upah]))).id
const hadir = (pk: string, tgl: string, hari = 1) => db.sebagai(admin, `insert into hari_kerja (pekerja_id, proyek_id, tanggal, hari) values ($1, $2, $3, $4)
  on conflict (pekerja_id, tanggal) do update set hari = excluded.hari`, [pk, p, tgl, hari])
const upah = (n: number, o: Record<string, unknown> = {}, uid = admin) => db.sebagai(uid, `select catat_upah($1)`, [JSON.stringify({
  id: ID(n), proyek_id: p, dari: '2026-08-03', sampai: '2026-08-08', tanggal: '2026-08-08', kas: 'tunai', nomor_bukti: `BNU ${n}`, uraian: 'Upah 3 s.d. 8 Agustus', penerima: 'Pekerja harian', ...o })])

test('upah: nominal transaksi dihitung dari hari kerja, periodenya terkunci, hapus transaksi membukanya lagi', async () => {
  const [a, b] = [await pekerja('Udin', 145_001), await pekerja('Asep', 100_000)]
  await hadir(a, '2026-08-03'); await hadir(a, '2026-08-04', 0.5); await hadir(b, '2026-08-03'); await hadir(b, '2026-08-10')
  await expect(upah(1, {}, pengawas)).rejects.toThrow(/Hanya Admin/)
  await upah(1); await upah(1) // kirim ulang tidak menggandakan
  expect(await db.admin(`select kategori, nominal::int n from transaksi`)).toEqual([{ kategori: 'upah', n: 317_502 }])
  await expect(upah(2, { dari: '2026-08-08', sampai: '2026-08-10' })).rejects.toThrow(/sudah dibayar/)
  await expect(hadir(a, '2026-08-05')).rejects.toThrow(/sudah dibayar/)
  await hadir(a, '2026-08-03')
  await expect(db.sebagai(admin, `delete from pekerja where id = $1`, [a])).rejects.toThrow(/sudah dibayar/)
  await expect(db.sebagai(admin, `update pekerja set upah_harian = 1 where id = $1`, [a])).rejects.toThrow(/tarif lama/)
  await expect(simpan(1, { kategori: 'upah', nominal: 5 })).rejects.toThrow(/daftar upah/)
  await db.sebagai(admin, `delete from transaksi where id = $1`, [ID(1)])
  expect(await db.admin(`select * from bayar_upah`)).toEqual([])
  await hadir(a, '2026-08-05')
  await expect(upah(3, { dari: '2026-06-01', sampai: '2026-06-07' })).rejects.toThrow(/Belum ada hari kerja/)
})

test('upah yang sudah terlanjur dicatat bisa ditautkan bila nominalnya sama', async () => {
  const a = await pekerja('Udin', 150_000)
  await hadir(a, '2026-08-03')
  await simpan(1, { kategori: 'upah', nominal: 140_000 }); await simpan(2, { kategori: 'upah', nominal: 150_000 })
  await expect(upah(9, { transaksi_id: ID(1) })).rejects.toThrow(/berbeda/)
  await upah(9, { transaksi_id: ID(2) })
  expect(await db.admin(`select transaksi_id from bayar_upah`)).toEqual([{ transaksi_id: ID(2) }])
  expect((await db.admin(`select 1 from transaksi`)).length).toBe(2)
})

const transport = (o: Record<string, unknown> = {}) => db.sebagai(admin, `select simpan_transport($1)`, [JSON.stringify({
  id: ID(50), proyek_id: p, tanggal: '2026-08-06', kegiatan: 'Rapat', nominal_per_orang: 50_000, penerima: [{ nama: 'A', jabatan: 'Ketua' }, { nama: 'B' }], bayar: null, ...o })])

test('transport: daftar dan transaksi tersimpan sekaligus; daftar terkunci selama transaksinya ada', async () => {
  await transport({ bayar: { id: ID(1), tanggal: '2026-08-06', kas: 'tunai', nomor_bukti: 'BNU 1', uraian: 'Transport rapat', penerima: '2 orang' } })
  expect(await db.admin(`select t.nominal::int n, t.kategori, x.id is not null as tertaut from transaksi t left join transport x on x.transaksi_id = t.id`)).toEqual([{ n: 100_000, kategori: 'transport', tertaut: true }])
  await expect(db.sebagai(admin, `delete from transport`)).rejects.toThrow(/buku kas/)
  await expect(db.sebagai(admin, `update transport set nominal_per_orang = 1`)).rejects.toThrow(/buku kas/)
  await expect(db.sebagai(admin, `delete from transport_penerima`)).rejects.toThrow(/buku kas/)
  await db.sebagai(admin, `delete from transaksi`)
  await db.sebagai(admin, `delete from transport`)
  // Gagal di transaksinya = daftarnya juga tidak tersimpan
  await expect(transport({ bayar: { id: ID(1), tanggal: '2099-01-01', kas: 'tunai', uraian: 'x' } })).rejects.toThrow(/belum tiba/)
  expect(await db.admin(`select id from transport`)).toEqual([])
})

test('transaksi bertanggal depan ditolak; berkas nota hanya ditempel Admin/TL dan lepas saat transaksinya dihapus', async () => {
  await expect(simpan(1, { tanggal: '2099-01-01' })).rejects.toThrow(/belum tiba/)
  await simpan(1)
  const nota = (uid: string, n: number) => db.sebagai(uid, `insert into berkas_proyek (proyek_id, folder, nama, path, ukuran_byte, transaksi_id) values ($1, 'administrasi', 'nota.jpg', $2, 10, $3)`, [p, `${p}/${n}/nota.jpg`, ID(1)])
  await expect(nota(pengawas, 1)).rejects.toThrow(/row-level security/)
  await nota(admin, 2)
  await tutup('2026-08')
  await nota(admin, 3) // nota boleh menyusul walau bukunya sudah ditutup
  await buka('2026-08')
  await db.sebagai(admin, `delete from transaksi`)
  expect(await db.admin(`select transaksi_id from berkas_proyek`)).toEqual([{ transaksi_id: null }, { transaksi_id: null }])
})
