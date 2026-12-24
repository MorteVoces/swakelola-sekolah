// @vitest-environment node
// Lembar RAB (simpan sekaligus) dan alur Minta dicek → Kembalikan/Kunci → Buka kunci.
import { beforeEach, expect, test } from 'vitest'
import { randomUUID } from 'node:crypto'
import { buatDb, type Db } from './harness'

let db: Db, kantor: string, tl: string, perencana: string, pengawas: string, admin: string, p: string, ahsp: string, sd: string, menu: string, item: string
const id1 = async (q: Promise<Record<string, unknown>[]>) => (await q)[0].id as string
const simpan = (uid: string, data: object, proyek = p) => db.sebagai(uid, 'select simpan_lembar_rab($1, $2)', [proyek, JSON.stringify(data)])
const proyek = async () => (await db.admin('select status_rab, status_jadwal, rab_diajukan_pada, rab_diajukan_oleh, rab_catatan, nilai_bantuan from proyek where id = $1', [p]))[0]

beforeEach(async () => {
  db = await buatDb()
  kantor = await id1(db.admin(`insert into kantor (nama) values ('A') returning id`))
  tl = await db.buatPengguna({ kantor, nama: 'TL', teamLeader: true })
  perencana = await db.buatPengguna({ kantor, nama: 'Perencana' })
  pengawas = await db.buatPengguna({ kantor, nama: 'Pengawas' })
  admin = await db.buatPengguna({ kantor, nama: 'Admin' })
  p = await id1(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN', '20311677', 'SD', 2026, 0) returning id`, [kantor]))
  for (const [u, j] of [[perencana, 'perencana'], [pengawas, 'pengawas'], [admin, 'admin']]) await db.admin('insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, $3)', [p, u, j])
  sd = await id1(db.admin(`insert into sumber_daya (kantor_id, kode, nama, jenis, satuan) values ($1, 'L.01', 'Pekerja', 'upah', 'OH') returning id`, [kantor]))
  await db.admin(`insert into harga_dasar (sumber_daya_id, daerah, tahun, harga) values ($1, 'Bogor', 2026, 100000)`, [sd])
  ahsp = await id1(db.admin(`insert into ahsp (kantor_id, kode, uraian, satuan) values ($1, 'A.1', 'Bata', 'm2') returning id`, [kantor]))
  await db.admin('insert into ahsp_komponen (ahsp_id, sumber_daya_id, koefisien) values ($1, $2, 0.5)', [ahsp, sd])
  await db.admin(`insert into rab_pengaturan (proyek_id, daerah, tahun) values ($1, 'Bogor', 2026)`, [p])
  menu = randomUUID(); item = randomUUID()
  await simpan(perencana, {
    menu: [{ id: menu, baru: true, urutan: 1, kategori: 'rehabilitasi', nama: 'Ruang Kelas 1', jumlah: 1, satuan: 'Ruang', judul_draf: ['Pekerjaan atap'] }],
    item: [{ id: item, baru: true, menu_id: menu, urutan: 1, kelompok: 'Pekerjaan dinding', uraian: 'Pasang bata', satuan: 'm2', volume: '10', ahsp_id: ahsp, harga_manual: null }],
  })
}, 60_000)

test('lembar: tambah tersimpan; ubah hanya kolom yang dikirim; pindah lalu hapus ruang dalam satu simpan', async () => {
  expect(await db.admin('select nama, judul_draf from rab_menu')).toEqual([{ nama: 'Ruang Kelas 1', judul_draf: ['Pekerjaan atap'] }])
  await db.admin(`update rab_item set volume = 25`)
  const menu2 = randomUUID()
  await simpan(perencana, {
    menu: [{ id: menu2, baru: true, urutan: 2, kategori: 'persiapan', nama: 'Toilet', jumlah: 1, satuan: 'Unit' }],
    item: [{ id: item, menu_id: menu2, uraian: 'Pasang bata merah' }],
    hapus_menu: [menu],
  })
  expect(await db.admin('select uraian, volume::text, menu_id from rab_item')).toEqual([{ uraian: 'Pasang bata merah', volume: '25.0000', menu_id: menu2 }])
  expect(await db.admin('select id from rab_menu')).toEqual([{ id: menu2 }])
})

test('lembar: batal semua bila satu baris gagal; ruang berisi pekerjaan orang lain tidak ikut terhapus', async () => {
  await expect(simpan(perencana, { menu: [{ id: menu, nama: 'Berubah' }], item: [{ id: randomUUID(), uraian: 'X' }] })).rejects.toThrow(/Muat ulang/)
  expect((await db.admin('select nama from rab_menu'))[0].nama).toBe('Ruang Kelas 1')
  await expect(simpan(perencana, { hapus_menu: [menu] })).rejects.toThrow(/pengguna lain/)
  await simpan(perencana, { hapus_item: [item], hapus_menu: [menu] })
  expect(await db.admin('select id from rab_menu')).toHaveLength(0)
})

test('lembar: pengawas dan admin ditolak; baris proyek lain tidak tersentuh', async () => {
  for (const u of [pengawas, admin]) await expect(simpan(u, { item: [{ id: item, uraian: 'X' }] })).rejects.toThrow(/tidak berhak/)
  const p2 = await id1(db.admin(`insert into proyek (kantor_id, nama_sekolah, npsn, jenjang, tahun_anggaran, nilai_bantuan) values ($1, 'SDN 2', '20311678', 'SD', 2026, 0) returning id`, [kantor]))
  await db.admin('insert into penugasan (proyek_id, pengguna_id, jabatan) values ($1, $2, $3)', [p2, perencana, 'perencana'])
  await expect(simpan(perencana, { item: [{ id: item, uraian: 'X' }] }, p2)).rejects.toThrow(/Muat ulang/)
  await simpan(perencana, { hapus_item: [item] }, p2)
  expect((await db.admin('select uraian from rab_item'))[0].uraian).toBe('Pasang bata')
})

test('minta dicek: RAB jadi hanya-baca untuk semua, nilai kontrak ikut; pengawas mengembalikan dengan catatan', async () => {
  await expect(db.sebagai(pengawas, 'select ajukan_rab($1, 1)', [p])).rejects.toThrow(/perencana/)
  await db.sebagai(perencana, 'select ajukan_rab($1, 555000)', [p])
  expect(await proyek()).toMatchObject({ status_rab: 'draf', rab_diajukan_oleh: perencana, nilai_bantuan: 555000 })
  for (const u of [perencana, tl]) await expect(simpan(u, { item: [{ id: item, uraian: 'X' }] })).rejects.toThrow(/menunggu dicek/)
  expect(await db.sebagai(perencana, `update rab_item set volume = 1 where id = $1 returning id`, [item])).toHaveLength(0)
  await expect(db.admin('update rab_item set volume = 1')).rejects.toThrow(/menunggu dicek/)
  await expect(db.sebagai(perencana, 'select simpan_backup($1)', [JSON.stringify({ proyek_id: p, rab_item_id: item, jenis: 'rencana', segmen: [{ qty: '1' }] })])).rejects.toThrow(/menunggu dicek/)
  await expect(db.sebagai(perencana, 'select ajukan_rab($1, 1)', [p])).rejects.toThrow(/sudah menunggu/)
  await expect(db.sebagai(perencana, 'select kembalikan_rab($1, $2)', [p, 'x'])).rejects.toThrow(/pengawas/)
  await expect(db.sebagai(pengawas, 'select kembalikan_rab($1, $2)', [p, ' '])).rejects.toThrow(/catatan/)
  await db.sebagai(pengawas, 'select kembalikan_rab($1, $2)', [p, 'Volume dinding salah'])
  expect(await proyek()).toMatchObject({ rab_diajukan_pada: null, rab_catatan: 'Volume dinding salah' })
  await simpan(perencana, { item: [{ id: item, volume: '12' }] })
  await db.sebagai(perencana, 'select ajukan_rab($1, 1)', [p])
  expect((await proyek()).rab_catatan).toBeNull()
  await db.sebagai(perencana, 'select tarik_rab($1)', [p])
  await expect(db.sebagai(perencana, 'select tarik_rab($1)', [p])).rejects.toThrow(/tidak sedang/)
})

test('minta dicek ditolak bila ada pekerjaan tanpa analisa atau tanpa harga dasar', async () => {
  await db.admin(`insert into rab_item (proyek_id, menu_id, urutan, uraian, satuan, volume, harga_manual) values ($1, $2, 2, 'Papan nama', 'ls', 1, 0)`, [p, menu])
  await expect(db.sebagai(perencana, 'select ajukan_rab($1, 1)', [p])).rejects.toThrow('1 pekerjaan belum punya analisa')
  await db.admin(`delete from rab_item where uraian = 'Papan nama'`)
  await db.admin('delete from harga_dasar')
  await expect(db.sebagai(perencana, 'select ajukan_rab($1, 1)', [p])).rejects.toThrow(/L\.01/)
})

test('kunci dari status menunggu: harga dibekukan, tanda menunggu dibersihkan, sinkron nilai tetap jalan sebelum dikunci', async () => {
  await db.sebagai(perencana, 'select ajukan_rab($1, 1)', [p])
  await db.sebagai(perencana, 'select sinkron_nilai_kontrak($1, 600000)', [p])
  await db.sebagai(pengawas, 'select sahkan_rab($1, 555000)', [p])
  expect(await proyek()).toMatchObject({ status_rab: 'disahkan', rab_diajukan_pada: null, nilai_bantuan: 555000 })
  expect(await db.admin('select harga from rab_item_komponen')).toEqual([{ harga: 100000 }])
})

test('perencana membuka RAB dan kurva S sampai lapangan mulai; sesudahnya hanya Team Leader dan kurva S tetap', async () => {
  const kunci = async () => { await db.sebagai(perencana, 'select sahkan_rab($1, 1)', [p]); await db.admin(`update proyek set status_jadwal = 'disahkan' where id = $1`, [p]) }
  await kunci()
  await expect(db.sebagai(pengawas, 'select buka_kembali_rab($1)', [p])).rejects.toThrow(/perencana/)
  await db.sebagai(perencana, 'select buka_kembali_rab($1)', [p])
  expect(await proyek()).toMatchObject({ status_rab: 'draf', status_jadwal: 'draf' })
  await kunci()
  await db.sebagai(perencana, 'select buka_kunci_jadwal($1)', [p])
  expect((await proyek()).status_jadwal).toBe('draf')
  await db.admin(`update proyek set status_jadwal = 'disahkan' where id = $1`, [p])
  await db.admin(`insert into laporan_harian (proyek_id, tanggal) values ($1, '2026-08-03')`, [p])
  expect((await db.sebagai(perencana, 'select lapangan_mulai($1) as m', [p]))[0].m).toBe(true)
  await expect(db.sebagai(perencana, 'select buka_kembali_rab($1)', [p])).rejects.toThrow(/lapangan sudah mulai/)
  await expect(db.sebagai(perencana, 'select buka_kunci_jadwal($1)', [p])).rejects.toThrow(/lapangan sudah mulai/)
  await db.sebagai(tl, 'select buka_kembali_rab($1)', [p])
  expect(await proyek()).toMatchObject({ status_rab: 'draf', status_jadwal: 'disahkan' })
})

test('impor ke RAB yang sudah berisi menambah ruang di bawahnya', async () => {
  await db.sebagai(perencana, 'select impor_rab($1, $2)', [p, JSON.stringify({
    menu: [{ kategori: 'persiapan', nama: 'Toilet', jumlah: 1, satuan: 'Unit' }],
    item: [{ menuIndex: 0, kode_ahsp: 'A.1', uraian: 'Bata', satuan: 'm2', volume: '1', harga_manual: null }],
  })])
  expect(await db.admin('select nama, urutan from rab_menu order by urutan')).toEqual([{ nama: 'Ruang Kelas 1', urutan: 1 }, { nama: 'Toilet', urutan: 2 }])
})
