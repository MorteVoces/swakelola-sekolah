// @vitest-environment node
import { expect, test } from 'vitest'
import { buatDb } from './harness'

test('tim bawaan: hanya Team Leader yang mengatur, terisi di proyek baru, yang nonaktif dilewati', async () => {
  const db = await buatDb()
  const kantor = (await db.admin(`insert into kantor (nama) values ('A') returning id`))[0].id as string
  const lain = (await db.admin(`insert into kantor (nama) values ('B') returning id`))[0].id as string
  const tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  const r = await db.buatPengguna({ kantor, nama: 'Rani' }), w = await db.buatPengguna({ kantor, nama: 'Budi' }), s = await db.buatPengguna({ kantor, nama: 'Sari' })
  const orangLain = await db.buatPengguna({ kantor: lain, nama: 'Luar' })
  await db.admin(`update pengguna set jabatan_utama = 'perencana' where id = $1`, [r])
  const buat = async (n: string) => (await db.sebagai(r, 'select simpan_proyek(null, $1, $2) id', [JSON.stringify({ nama_sekolah: 'SDN', npsn: n, jenjang: 'SD', tahun_anggaran: 2026 }), '[]']))[0].id
  const tim = (p: unknown) => db.admin('select jabatan, pengguna_id from penugasan where proyek_id = $1 order by jabatan', [p])
  const atur = (oleh: string, j: string, u: string) => db.sebagai(oleh, 'insert into tim_bawaan (kantor_id, jabatan, pengguna_id) values ($1, $2, $3)', [kantor, j, u])

  const lama = await buat('20311670')
  await expect(atur(w, 'pengawas', w)).rejects.toThrow(/row-level security/)
  await expect(atur(tl, 'pengawas', orangLain)).rejects.toThrow(/row-level security/)
  await expect(atur(tl, 'perencana', r)).rejects.toThrow(/check constraint/)
  await atur(tl, 'pengawas', w); await atur(tl, 'admin', s)
  expect(await db.sebagai(r, 'select jabatan from tim_bawaan')).toHaveLength(2)
  expect(await db.sebagai(orangLain, 'select jabatan from tim_bawaan')).toHaveLength(0)
  expect(await tim(await buat('20311671'))).toEqual([{ jabatan: 'admin', pengguna_id: s }, { jabatan: 'pengawas', pengguna_id: w }, { jabatan: 'perencana', pengguna_id: r }])
  expect(await tim(lama)).toHaveLength(1)
  await db.admin('update pengguna set aktif = false where id = $1', [w])
  expect((await tim(await buat('20311672'))).map((x) => x.jabatan)).toEqual(['admin', 'perencana'])
}, 60_000)
