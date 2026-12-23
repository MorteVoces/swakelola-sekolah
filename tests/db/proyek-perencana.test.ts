// @vitest-environment node
// Perencana boleh membuat proyek (otomatis jadi perencana proyek itu) dan mengubah identitas proyeknya;
// yang lain (pengawas/admin saja) tidak. Nilai kontrak tidak lagi diketik di form proyek.
import { beforeEach, expect, test } from 'vitest'
import { buatDb, type Db } from './harness'

let db: Db
let kantorA: string, kantorB: string, perencana: string, pengawas: string, tl: string, baru: string, luar: string
let p0: string

const one = async <T = Record<string, unknown>>(q: Promise<Record<string, unknown>[]>) => (await q)[0] as T
const data = (nama: string) => ({ nama_sekolah: nama, npsn: '20311677', jenjang: 'SD', tahun_anggaran: 2026 })

beforeEach(async () => {
  db = await buatDb()
  kantorA = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('A') returning id`))).id
  kantorB = (await one<{ id: string }>(db.admin(`insert into kantor (nama) values ('B') returning id`))).id
  perencana = await db.buatPengguna({ kantor: kantorA, nama: 'Perencana' })
  pengawas = await db.buatPengguna({ kantor: kantorA, nama: 'Pengawas' })
  tl = await db.buatPengguna({ kantor: kantorA, nama: 'TL', teamLeader: true })
  baru = await db.buatPengguna({ kantor: kantorA, nama: 'Baru' })
  luar = await db.buatPengguna({ kantor: kantorB, nama: 'Luar' })
  p0 = (await one<{ id: string }>(db.admin(
    `insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN Lama', '20311678', 'SD', 2026, 0) returning id`, [kantorA]))).id
  await db.admin('insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, $3), ($1, $4, $5)', [p0, perencana, 'perencana', pengawas, 'pengawas'])
}, 60_000)

test('perencana membuat proyek baru: tersimpan di kantornya dan ia jadi perencana proyek itu', async () => {
  const { id } = await one<{ id: string }>(db.sebagai(perencana, 'select public.simpan_proyek(null, $1, $2) as id', [data('SDN Baru'), '[]']))
  expect(await db.admin('select kantor_id, nama_sekolah, nilai_bantuan::int n from proyek where id = $1', [id])).toEqual([{ kantor_id: kantorA, nama_sekolah: 'SDN Baru', n: 0 }])
  expect(await db.admin('select pengguna_id, jabatan from penugasan where proyek_id = $1', [id])).toEqual([{ pengguna_id: perencana, jabatan: 'perencana' }])
  expect(await db.sebagai(perencana, 'select nama_sekolah from proyek where id = $1', [id])).toEqual([{ nama_sekolah: 'SDN Baru' }])
})

test('team leader tetap bisa membuat proyek (tanpa penugasan otomatis); pengawas saja & pengguna tanpa jabatan ditolak', async () => {
  const { id } = await one<{ id: string }>(db.sebagai(tl, 'select public.simpan_proyek(null, $1, $2) as id', [data('SDN TL'), '[]']))
  expect(await db.admin('select count(*)::int n from penugasan where proyek_id = $1', [id])).toEqual([{ n: 0 }])
  await expect(db.sebagai(pengawas, 'select public.simpan_proyek(null, $1, $2)', [data('X'), '[]'])).rejects.toThrow(/perencana atau Team Leader/)
  await expect(db.sebagai(baru, 'select public.simpan_proyek(null, $1, $2)', [data('X'), '[]'])).rejects.toThrow(/perencana atau Team Leader/)
})

test('perencana mengubah identitas proyeknya sendiri; tidak bisa mengubah proyek lain, kantor lain, status RAB atau nilai lewat form', async () => {
  await db.sebagai(perencana, 'select public.simpan_proyek($1, $2, $3)', [p0, { ...data('SDN Lama Diganti'), nilai_bantuan: 999 }, '[]'])
  expect(await db.admin('select nama_sekolah, nilai_bantuan::int n, status_rab from proyek where id = $1', [p0])).toEqual([{ nama_sekolah: 'SDN Lama Diganti', n: 0, status_rab: 'draf' }])
  await expect(db.sebagai(pengawas, 'select public.simpan_proyek($1, $2, $3)', [p0, data('Y'), '[]'])).rejects.toThrow(/tidak berhak/)
  await expect(db.sebagai(luar, 'select public.simpan_proyek($1, $2, $3)', [p0, data('Y'), '[]'])).rejects.toThrow(/tidak berhak/)
  // pembaruan langsung lewat REST tetap hanya untuk TL
  await db.sebagai(perencana, `update proyek set status_rab = 'disahkan' where id = $1`, [p0]).catch(() => undefined)
  expect(await db.admin('select status_rab from proyek where id = $1', [p0])).toEqual([{ status_rab: 'draf' }])
})
