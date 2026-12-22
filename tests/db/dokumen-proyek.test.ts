// @vitest-environment node
// Dokumen proyek = repositori berkas (bucket privat 'dokumen') + foto eksterior bangunan (tampak depan/belakang/kanan/kiri).
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, tl: string, pengawas: string, perencana: string, luar: string, p: string, q: string
const one = async <T>(x: Promise<Record<string, unknown>[]>) => (await x)[0] as T
const objek = (uid: string, name: string) =>
  db.sebagai(uid, `insert into storage.objects (bucket_id, name, metadata) values ('dokumen', $1, '{"size": 10}') returning name`, [name])
const berkas = (uid: string, proyek: string, path: string, ukuran = 1000) =>
  db.sebagai(uid, `insert into berkas_proyek (proyek_id, folder, nama, path, jenis_mime, ukuran_byte) values ($1, 'kontrak', 'SK.pdf', $2, 'application/pdf', $3) returning id`, [proyek, path, ukuran])
const foto = async (proyek: string, oleh: string) => {
  const id = crypto.randomUUID()
  await db.admin(`insert into foto (id, proyek_id, tahap, sumber, path, path_thumb, ukuran_byte, dibuat_oleh) values ($1, $2, 'nol', 'kamera', $3, $4, 10, $5)`,
    [id, proyek, `${proyek}/${id}.jpg`, `${proyek}/${id}-t.jpg`, oleh])
  return id
}

beforeEach(async () => {
  db = await buatDb()
  kantor = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  perencana = await db.buatPengguna({ kantor, nama: 'Perencana' })
  luar = await db.buatPengguna({ kantor, nama: 'Bukan anggota' })
  const buat = async () => (await one<{ id: string }>(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 1) returning id`, [kantor]))).id
  p = await buat()
  q = await buat()
  await db.admin(`insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, 'pengawas'), ($1, $3, 'perencana')`, [p, pengawas, perencana])
}, 30_000)

test('berkas proyek: anggota mana pun boleh unggah & melihat; bukan anggota tidak; path wajib di folder proyek; maksimal 20 MB', async () => {
  await objek(pengawas, `${p}/a/SK.pdf`)
  const { id } = await one<{ id: string }>(berkas(pengawas, p, `${p}/a/SK.pdf`))
  expect(await db.admin(`select dibuat_oleh = $2 as ok from berkas_proyek where id = $1`, [id, pengawas])).toEqual([{ ok: true }])
  expect(await db.sebagai(perencana, `select nama from berkas_proyek`)).toEqual([{ nama: 'SK.pdf' }])
  expect(await db.sebagai(perencana, `select name from storage.objects where bucket_id = 'dokumen'`)).toEqual([{ name: `${p}/a/SK.pdf` }])
  expect(await db.sebagai(luar, `select id from berkas_proyek`)).toEqual([])
  await expect(objek(luar, `${p}/b/X.pdf`)).rejects.toThrow()
  await expect(berkas(luar, p, `${p}/b/X.pdf`)).rejects.toThrow()
  await expect(berkas(pengawas, p, `${q}/c/X.pdf`)).rejects.toThrow()
  await expect(berkas(pengawas, p, `${p}/d/besar.pdf`, 20 * 1024 * 1024 + 1)).rejects.toThrow()
})

test('berkas proyek: hanya pengunggah atau TL yang mengubah nama/folder dan menghapus', async () => {
  await objek(pengawas, `${p}/a/SK.pdf`)
  const { id } = await one<{ id: string }>(berkas(pengawas, p, `${p}/a/SK.pdf`))
  expect(await db.sebagai(perencana, `update berkas_proyek set nama = 'x' where id = $1 returning id`, [id])).toEqual([])
  expect(await db.sebagai(perencana, `delete from berkas_proyek where id = $1 returning id`, [id])).toEqual([])
  expect(await db.sebagai(perencana, `delete from storage.objects where bucket_id = 'dokumen' returning name`)).toEqual([])
  await expect(db.sebagai(pengawas, `update berkas_proyek set path = 'x' where id = $1`, [id])).rejects.toThrow()
  expect(await db.sebagai(pengawas, `update berkas_proyek set nama = 'SK Penetapan.pdf', folder = 'administrasi' where id = $1 returning nama`, [id])).toEqual([{ nama: 'SK Penetapan.pdf' }])
  expect(await db.sebagai(tl, `delete from berkas_proyek where id = $1 returning id`, [id])).toEqual([{ id }])
  expect(await db.sebagai(pengawas, `delete from storage.objects where bucket_id = 'dokumen' returning name`)).toEqual([{ name: `${p}/a/SK.pdf` }])
})

test('foto eksterior: pengawas memilih satu foto per sisi dari foto proyek ini; perencana hanya baca; foto dihapus ikut lepas', async () => {
  const f1 = await foto(p, pengawas)
  const f2 = await foto(p, pengawas)
  const fLain = await foto(q, tl)
  await db.sebagai(pengawas, `insert into foto_eksterior (proyek_id, sisi, foto_id) values ($1, 'depan', $2)`, [p, f1])
  await db.sebagai(pengawas, `insert into foto_eksterior (proyek_id, sisi, foto_id) values ($1, 'depan', $2) on conflict (proyek_id, bangunan, sisi) do update set foto_id = excluded.foto_id`, [p, f2])
  expect(await db.sebagai(perencana, `select sisi, foto_id from foto_eksterior`)).toEqual([{ sisi: 'depan', foto_id: f2 }])
  await expect(db.sebagai(pengawas, `insert into foto_eksterior (proyek_id, sisi, foto_id) values ($1, 'kiri', $2)`, [p, fLain])).rejects.toThrow()
  await expect(db.sebagai(pengawas, `insert into foto_eksterior (proyek_id, sisi, foto_id) values ($1, 'atas', $2)`, [p, f1])).rejects.toThrow()
  await expect(db.sebagai(perencana, `insert into foto_eksterior (proyek_id, sisi, foto_id) values ($1, 'kiri', $2)`, [p, f1])).rejects.toThrow()
  await db.admin(`delete from foto where id = $1`, [f2])
  expect(await db.admin(`select count(*)::int n from foto_eksterior`)).toEqual([{ n: 0 }])
})

test('foto eksterior per bangunan: tiap bangunan punya empat tampak sendiri; nama bangunan bisa diganti; nama kosong ditolak', async () => {
  const f1 = await foto(p, pengawas)
  await db.sebagai(pengawas, `insert into foto_eksterior (proyek_id, sisi, foto_id) values ($1, 'depan', $2)`, [p, f1])
  await db.sebagai(pengawas, `insert into foto_eksterior (proyek_id, bangunan, sisi, foto_id) values ($1, 'Gedung B', 'depan', $2)`, [p, f1])
  expect(await db.sebagai(perencana, `select bangunan, sisi from foto_eksterior where proyek_id = $1 order by bangunan`, [p]))
    .toEqual([{ bangunan: 'Bangunan 1', sisi: 'depan' }, { bangunan: 'Gedung B', sisi: 'depan' }])
  await db.sebagai(pengawas, `update foto_eksterior set bangunan = 'Gedung A' where proyek_id = $1 and bangunan = 'Bangunan 1'`, [p])
  expect(await db.admin(`select bangunan from foto_eksterior where proyek_id = $1 order by bangunan`, [p])).toEqual([{ bangunan: 'Gedung A' }, { bangunan: 'Gedung B' }])
  await expect(db.sebagai(pengawas, `insert into foto_eksterior (proyek_id, bangunan, sisi, foto_id) values ($1, '  ', 'kiri', $2)`, [p, f1])).rejects.toThrow()
  await expect(db.sebagai(pengawas, `update foto_eksterior set bangunan = 'Gedung B' where proyek_id = $1 and bangunan = 'Gedung A'`, [p])).rejects.toThrow()
  await db.admin(`delete from foto_eksterior where proyek_id = $1`, [p])
})

test('review: proyek dihapus — TL kantor itu masih bisa melihat & menghapus berkas dokumennya; penyapu dokumen_yatim menemukannya', async () => {
  await db.admin(`insert into storage.objects (bucket_id, name, owner_id, created_at, updated_at) values ('dokumen', $1, $2, now() - interval '2 days', now() - interval '2 days')`, [`${q}/a/SK.pdf`, tl])
  await db.admin('delete from proyek where id = $1', [q])
  expect(await db.sebagai(tl, `select name from storage.objects where bucket_id = 'dokumen'`)).toEqual([{ name: `${q}/a/SK.pdf` }])
  expect(await db.sebagai(tl, 'select name from dokumen_yatim()')).toEqual([{ name: `${q}/a/SK.pdf` }])
  expect(await db.sebagai(tl, `delete from storage.objects where bucket_id = 'dokumen' returning name`)).toHaveLength(1)
})

test('review: dokumen_yatim hanya objek tanpa baris berkas_proyek, berumur > 1 hari; bukan TL ditolak', async () => {
  await db.admin(`insert into storage.objects (bucket_id, name, created_at, updated_at) values
    ('dokumen', $1, now() - interval '2 days', now() - interval '2 days'), ('dokumen', $2, now() - interval '2 days', now() - interval '2 days'), ('dokumen', $3, now(), now())`,
    [`${p}/a/SK.pdf`, `${p}/b/yatim.pdf`, `${p}/c/baru.pdf`])
  await berkas(pengawas, p, `${p}/a/SK.pdf`)
  expect(await db.sebagai(tl, 'select name from dokumen_yatim()')).toEqual([{ name: `${p}/b/yatim.pdf` }])
  await expect(db.sebagai(pengawas, 'select * from dokumen_yatim()')).rejects.toThrow(/Hanya Team Leader/)
})
