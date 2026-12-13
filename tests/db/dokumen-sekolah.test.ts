// @vitest-environment node
// Dokumen administrasi pihak sekolah (diurus Admin): nomor & tanggal Laporan Pendahuluan, Laporan Kemajuan, BAST (P2SP→KS, KS→PPK).
// Kuitansi BOSP: kode rekening, kode kegiatan, nama & jabatan wakil penerima di transaksi. Pejabat PPK untuk BAST ke pemberi bantuan.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, tl: string, admin: string, pengawas: string, luar: string, p: string
const one = async <T>(x: Promise<Record<string, unknown>[]>) => (await x)[0] as T

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  luar = await db.buatPengguna({ kantor, nama: 'Luar' })
  p = (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'admin'), ($1, $3, 'pengawas')`, [p, admin, pengawas])
}, 30_000)

const simpanDok = (uid: string, jenis: string, nomor: string, tanggal: string) =>
  db.sebagai(uid, `insert into dokumen_sekolah (proyek_id, jenis, nomor, tanggal) values ($1, $2, $3, $4)
    on conflict (proyek_id, jenis) do update set nomor = excluded.nomor, tanggal = excluded.tanggal returning jenis`, [p, jenis, nomor, tanggal])

test('Admin mengisi nomor & tanggal dokumen sekolah; pengawas hanya baca; bukan anggota tidak melihat', async () => {
  expect(await simpanDok(admin, 'kemajuan', '421/015/SD', '2026-10-01')).toEqual([{ jenis: 'kemajuan' }])
  expect(await simpanDok(admin, 'kemajuan', '421/016/SD', '2026-10-02')).toEqual([{ jenis: 'kemajuan' }])
  expect(await simpanDok(tl, 'bast_dinas', '421/090/SD', '2026-11-30')).toEqual([{ jenis: 'bast_dinas' }])
  await expect(simpanDok(pengawas, 'pendahuluan', 'X', '2026-08-01')).rejects.toThrow()
  expect(await db.sebagai(pengawas, `select jenis, nomor from dokumen_sekolah order by jenis`))
    .toEqual([{ jenis: 'bast_dinas', nomor: '421/090/SD' }, { jenis: 'kemajuan', nomor: '421/016/SD' }])
  expect(await db.sebagai(luar, `select jenis from dokumen_sekolah`)).toEqual([])
  await expect(simpanDok(admin, 'lainnya', 'X', '2026-08-01')).rejects.toThrow()
})

test('transaksi menyimpan kode rekening, kode kegiatan, nama & jabatan wakil penerima untuk kuitansi', async () => {
  const id = 'dddddddd-0000-0000-0000-000000000001'
  await db.sebagai(admin, `select simpan_transaksi($1)`, [JSON.stringify({
    id, proyek_id: p, tanggal: '2026-08-07', uraian: 'Cat tembok', jenis: 'keluar', kas: 'tunai', kategori: 'bahan', nominal: 643200,
    penerima: 'TB MURNI', nomor_bukti: '', kode_rekening: '5.1.02.03.03.0001', kode_kegiatan: '05.08.01',
    penerima_wakil: 'Komang Ruta', penerima_jabatan: 'Direktur', pajak: [],
  })])
  expect(await db.admin(`select kode_rekening, kode_kegiatan, penerima_wakil, penerima_jabatan from transaksi where id = $1`, [id]))
    .toEqual([{ kode_rekening: '5.1.02.03.03.0001', kode_kegiatan: '05.08.01', penerima_wakil: 'Komang Ruta', penerima_jabatan: 'Direktur' }])
})

test('pejabat PPK (penerima BAST dari sekolah) disimpan lewat simpan_proyek', async () => {
  await db.sebagai(tl, `select simpan_proyek($1, $2, $3)`, [p,
    JSON.stringify({ nama_sekolah: 'SDN', npsn: '20311677', jenjang: 'SD', tahun_anggaran: 2026, nilai_bantuan: 1 }),
    JSON.stringify([{ peran: 'kepala_sekolah', nama: 'Bu Kepala', nip: '' }, { peran: 'ppk', nama: 'Pak PPK, S.E.', nip: '197807212008010090' }])])
  expect(await db.admin(`select peran, nama from pejabat_proyek where proyek_id = $1 order by peran`, [p]))
    .toEqual([{ peran: 'kepala_sekolah', nama: 'Bu Kepala' }, { peran: 'ppk', nama: 'Pak PPK, S.E.' }])
})
