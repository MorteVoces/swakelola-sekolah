// @vitest-environment node
// I5: setiap urutan baca berhalaman di klien harus memuat kunci unik, supaya tidak ada baris dobel/hilang antar halaman.
import { expect, test } from 'vitest'
import { buatDb } from './harness'
import { URUT_KEUANGAN } from '../../src/modules/keuangan/api-keuangan'
import { URUT_PENGAWASAN } from '../../src/modules/pengawasan/api-pengawasan'
import { URUT_PBJ } from '../../src/modules/pbj/api-pbj'

test('kolom urut tiap tabel mencakup satu indeks unik (dalam lingkup proyek)', async () => {
  const db = await buatDb()
  const unik = await db.admin(`
    select t.relname tabel, array_agg(a.attname::text order by a.attname) kolom
    from pg_index i join pg_class t on t.oid = i.indrelid join pg_attribute a on a.attrelid = t.oid and a.attnum = any(i.indkey)
    where i.indisunique and t.relnamespace = 'public'::regnamespace group by i.indexrelid, t.relname`) as { tabel: string; kolom: string[] }[]
  for (const [tabel, urut] of Object.entries({ ...URUT_KEUANGAN, ...URUT_PENGAWASAN, ...URUT_PBJ })) {
    const cocok = unik.filter((u) => u.tabel === tabel).some((u) => u.kolom.every((k) => urut.includes(k) || k === 'proyek_id'))
    expect(cocok, `${tabel}: ${urut.join(',')}`).toBe(true)
  }
}, 60_000)
