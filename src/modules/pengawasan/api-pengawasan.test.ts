import { vi, type Mock } from 'vitest'
import { bacaAntreanHarian, bacaGagalHarian, kirimAntreanHarian, simpanHarian, type HarianKirim } from './api-pengawasan'
import { supabase } from '../../lib/supabase'

vi.mock('../../lib/supabase', () => ({ supabase: { rpc: vi.fn() } }))

const lap = (o: Partial<HarianKirim> = {}): HarianKirim => ({
  id: 'h1', proyek_id: 'p1', tanggal: '2026-08-05', cuaca_pagi: 'cerah', cuaca_siang: null, cuaca_sore: null,
  catatan: '', kendala: '', tenaga: [], alat: [], material: [], kegiatan: [], ...o,
})

beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })

test('sinyal putus: laporan masuk antrean, bukan hilang', async () => {
  ;(supabase.rpc as Mock).mockRejectedValue(new TypeError('Failed to fetch'))
  expect(await simpanHarian(lap())).toBe('antre')
  expect(bacaAntreanHarian().map((x) => x.id)).toEqual(['h1'])
})

test('laporan tanggal sama menggantikan antrean lama, tidak dobel', async () => {
  ;(supabase.rpc as Mock).mockRejectedValue(new TypeError('Failed to fetch'))
  await simpanHarian(lap())
  await simpanHarian(lap({ id: 'h2', catatan: 'revisi' }))
  expect(bacaAntreanHarian().map((x) => x.id)).toEqual(['h2'])
})

test('galat data (bukan jaringan) dilempar ke pengguna', async () => {
  ;(supabase.rpc as Mock).mockResolvedValue({ data: null, error: { message: 'new row violates row-level security' } })
  await expect(simpanHarian(lap())).rejects.toThrow(/row-level/)
  expect(bacaAntreanHarian()).toEqual([])
})

test('kirim antrean saat sinyal kembali mengosongkan antrean', async () => {
  ;(supabase.rpc as Mock).mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await simpanHarian(lap())
  ;(supabase.rpc as Mock).mockResolvedValue({ data: 'h1', error: null })
  expect(await kirimAntreanHarian()).toBe(1)
  expect(bacaAntreanHarian()).toEqual([])
})

test('I2: galat sesi/server (bukan data) tidak membuang laporan dari antrean', async () => {
  ;(supabase.rpc as Mock).mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await simpanHarian(lap())
  ;(supabase.rpc as Mock).mockResolvedValue({ data: null, error: { message: 'JWT expired', code: 'PGRST301' } })
  expect(await kirimAntreanHarian()).toBe(0)
  expect(bacaAntreanHarian().map((x) => x.id)).toEqual(['h1'])
})

test('I2: galat data (mis. tanggal bentrok) memindahkan laporan ke daftar gagal yang terlihat', async () => {
  ;(supabase.rpc as Mock).mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await simpanHarian(lap())
  ;(supabase.rpc as Mock).mockResolvedValue({ data: null, error: { message: 'Sudah ada laporan harian', code: '23505' } })
  await kirimAntreanHarian()
  expect(bacaAntreanHarian()).toEqual([])
  expect(bacaGagalHarian().map((x) => [x.laporan.id, x.pesan])).toEqual([['h1', 'Sudah ada laporan harian']])
})

test('I2: laporan yang masuk antrean selagi pengiriman berjalan tidak hilang', async () => {
  ;(supabase.rpc as Mock).mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await simpanHarian(lap())
  let lepas: (v: unknown) => void = () => {}
  ;(supabase.rpc as Mock).mockImplementationOnce(() => new Promise((ok) => { lepas = ok }))
  const kirimPertama = kirimAntreanHarian()
  ;(supabase.rpc as Mock).mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await simpanHarian(lap({ id: 'h9', tanggal: '2026-08-06' }))
  lepas({ data: 'h1', error: null })
  await kirimPertama
  expect(bacaAntreanHarian().map((x) => x.id)).toEqual(['h9'])
})

test('simpan berhasil saat ada sinyal membuang salinan lama tanggal itu di antrean (tidak menimpa data baru)', async () => {
  ;(supabase.rpc as Mock).mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await simpanHarian(lap({ kegiatan: [{ rab_item_id: 'X', volume: '1' }] }))
  expect(bacaAntreanHarian()).toHaveLength(1)
  ;(supabase.rpc as Mock).mockResolvedValue({ data: 'h1', error: null })
  expect(await simpanHarian(lap({ kegiatan: [{ rab_item_id: 'X', volume: '1' }, { rab_item_id: 'Y', volume: '2' }] }))).toBe('terkirim')
  expect(bacaAntreanHarian()).toEqual([])
  expect(await kirimAntreanHarian()).toBe(0)
})
