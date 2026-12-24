// @vitest-environment node
import { expect, test } from 'vitest'
import { buatDb } from './harness'

test('peran utama: hanya Team Leader yang memberi; perencana tanpa proyek bisa membuat proyek pertamanya', async () => {
  const db = await buatDb()
  const kantor = (await db.admin(`insert into kantor (nama) values ('A') returning id`))[0].id as string
  const tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  const u = await db.buatPengguna({ kantor, nama: 'Baru' })
  const buat = (n: string) => db.sebagai(u, 'select simpan_proyek(null, $1, $2) id', [JSON.stringify({ nama_sekolah: 'SDN', npsn: n, jenjang: 'SD', tahun_anggaran: 2026 }), '[]'])
  const beri = (oleh: string, j: string) => db.sebagai(oleh, 'update pengguna set jabatan_utama = $1 where id = $2 returning id', [j, u])
  expect(await beri(u, 'perencana')).toHaveLength(0)
  await expect(buat('20311677')).rejects.toThrow(/perencana atau Team Leader/)
  await expect(beri(tl, 'bos')).rejects.toThrow(/check constraint/)
  await beri(tl, 'pengawas')
  await expect(buat('20311677')).rejects.toThrow(/perencana atau Team Leader/)
  await beri(tl, 'perencana')
  const id = (await buat('20311677'))[0].id
  expect(await db.sebagai(u, 'select jabatan from penugasan where proyek_id = $1 and pengguna_id = $2', [id, u])).toEqual([{ jabatan: 'perencana' }])
  // Peran utama tidak memberi hak di proyek orang lain
  const lain = (await db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'X', '20311699', 'SD', 2026, 1) returning id`, [kantor]))[0].id
  expect(await db.sebagai(u, 'select id from proyek where id = $1', [lain])).toHaveLength(0)
  await db.admin('update pengguna set aktif = false where id = $1', [u])
  await expect(buat('20311678')).rejects.toThrow()
}, 60_000)
