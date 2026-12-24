import { bolehAturSandi, validasiAturSandi } from './validasi'

const ID = '00000000-0000-4000-8000-000000000001'
test('validasi isian atur sandi', () => {
  expect(validasiAturSandi(null).ok).toBe(false)
  expect(validasiAturSandi({ penggunaId: 'x', sandi: 'rahasia123' })).toEqual({ ok: false, pesan: 'Anggota tidak dikenal' })
  expect(validasiAturSandi({ penggunaId: ID, sandi: 'pendek' })).toEqual({ ok: false, pesan: 'Kata sandi minimal 8 karakter' })
  expect(validasiAturSandi({ penggunaId: ID, sandi: 'rahasia123' })).toEqual({ ok: true, data: { penggunaId: ID, sandi: 'rahasia123' } })
})

test('hanya Team Leader aktif, untuk anggota kantornya yang bukan Team Leader', () => {
  const tl = { kantor_id: 'k1', team_leader: true, aktif: true }
  const anggota = { kantor_id: 'k1', team_leader: false, aktif: true }
  expect(bolehAturSandi(tl, anggota)).toBeNull()
  expect(bolehAturSandi(null, anggota)).toMatch(/Hanya Team Leader/)
  expect(bolehAturSandi(anggota, anggota)).toMatch(/Hanya Team Leader/)
  expect(bolehAturSandi({ ...tl, aktif: false }, anggota)).toMatch(/Hanya Team Leader/)
  expect(bolehAturSandi(tl, { ...anggota, kantor_id: 'k2' })).toBe('Anggota tidak dikenal')
  expect(bolehAturSandi(tl, null)).toBe('Anggota tidak dikenal')
  expect(bolehAturSandi(tl, tl)).toMatch(/orangnya sendiri/)
})
