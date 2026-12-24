import { useQuery } from '@tanstack/react-query'
import { ambilSemua } from '../../lib/ambil-semua'
import { supabase } from '../../lib/supabase'
import type { Ahsp, AhspKomponen, HargaDasar, Pustaka, SumberDaya } from '../../lib/db-types'
import { desDb, keTeksDb } from './desimal'
import type { AhspImpor, SumberDayaImpor } from './excel-core'

const cek = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}

export type AhspLengkap = Ahsp & { komponen: AhspKomponen[] }

export const daftarSumberDaya = () =>
  ambilSemua<SumberDaya>((a, z) => supabase.from('sumber_daya').select('*').order('kode').order('id').range(a, z))

export const daftarHargaDasar = (daerah: string, tahun: number) =>
  ambilSemua<HargaDasar>((a, z) =>
    supabase.from('harga_dasar').select('*').eq('daerah', daerah).eq('tahun', tahun).order('sumber_daya_id').range(a, z))

export async function daftarDaerahTahun(): Promise<{ daerah: string; tahun: number }[]> {
  const rows = await ambilSemua<{ daerah: string; tahun: number }>((a, z) =>
    supabase.from('harga_dasar').select('daerah, tahun').order('daerah').order('tahun').order('sumber_daya_id').range(a, z))
  const unik = new Map(rows.map((r) => [`${r.daerah}|${r.tahun}`, r]))
  return [...unik.values()].sort((a, b) => b.tahun - a.tahun || a.daerah.localeCompare(b.daerah))
}

export const daftarAhsp = () =>
  ambilSemua<AhspLengkap>((a, z) => supabase.from('ahsp').select('*, komponen:ahsp_komponen(*)').order('kode').order('id').range(a, z))

export async function simpanHargaDasar(sumberDayaId: string, daerah: string, tahun: number, harga: bigint) {
  const r = await supabase
    .from('harga_dasar')
    .upsert({ sumber_daya_id: sumberDayaId, daerah, tahun, harga: Number(harga) }, { onConflict: 'sumber_daya_id,daerah,tahun' })
    .select('sumber_daya_id')
  if (!cek<unknown[]>(r).length) throw new Error('Tidak tersimpan: Anda tidak berhak mengelola pustaka')
}

/** Komponen dirujuk dengan id sumber daya (boleh dari pustaka lain sekantor) atau kode di pustaka tujuan. */
export type KomponenSimpan = { sumber_daya_id: string; koefisien: string } | { kode_sumber_daya: string; koefisien: string }

/** Simpan satu AHSP beserta komponennya (satu transaksi lewat impor_ahsp). */
export async function simpanAhsp(
  a: { kode: string; uraian: string; satuan: string; overhead_persen?: number; komponen: KomponenSimpan[] },
  pustakaId: string,
) {
  cek(await supabase.rpc('impor_ahsp', { p: [a], p_pustaka: pustakaId }))
}

/** Simpan analisa buatan perencana ke pustaka Custom kantor (dipakai dari RAB lewat "Tambah analisa baru"). */
export const simpanAhspCustom = (a: { kode: string; uraian: string; satuan: string; overhead_persen?: number; komponen: KomponenSimpan[] }, pustakaCustomId: string) =>
  simpanAhsp(a, pustakaCustomId)

export async function imporSumberDaya(data: SumberDayaImpor[], daerah: string, tahun: number, pustakaId: string) {
  cek(await supabase.rpc('impor_sumber_daya', { p: data.map((d) => ({ ...d, harga: Number(d.harga) })), p_daerah: daerah, p_tahun: tahun, p_pustaka: pustakaId }))
}

/** Ubah nama, satuan, kategori, atau TKDN satu sumber daya (kode dan jenis tetap). */
export async function ubahSumberDaya(id: string, u: Partial<Pick<SumberDaya, 'nama' | 'satuan' | 'kategori' | 'tkdn_persen'>>) {
  if (!cek<unknown[]>(await supabase.from('sumber_daya').update(u).eq('id', id).select('id')).length) {
    throw new Error('Tidak tersimpan: material sudah dihapus atau Anda tidak berhak mengubahnya')
  }
}

/** Hapus sumber daya; database menolak bila masih dipakai analisa. */
export async function hapusSumberDaya(id: string) {
  const r = await supabase.from('sumber_daya').delete().eq('id', id).select('id')
  if (r.error?.code === '23503') throw new Error('Tidak bisa dihapus: masih dipakai di analisa')
  if (!cek<unknown[]>(r).length) throw new Error('Tidak terhapus: material sudah tidak ada atau Anda tidak berhak menghapusnya')
}

/**
 * Gabungkan `asal` ke `tujuan`: analisa yang memakai asal beralih ke tujuan (koefisien dijumlah bila keduanya dipakai),
 * harga daerah/tahun yang belum ada di tujuan disalin, lalu asal dihapus. Aman diulang bila terputus di tengah,
 * karena asal baru dihapus setelah semua analisa beralih.
 */
export async function gabungSumberDaya(asal: string, tujuan: string) {
  const harga = cek<HargaDasar[]>(await supabase.from('harga_dasar').select('*').in('sumber_daya_id', [asal, tujuan]))
  const ada = new Set(harga.filter((h) => h.sumber_daya_id === tujuan).map((h) => `${h.daerah}|${h.tahun}`))
  const salin = harga.filter((h) => h.sumber_daya_id === asal && !ada.has(`${h.daerah}|${h.tahun}`))
  if (salin.length) cek(await supabase.from('harga_dasar').insert(salin.map((h) => ({ sumber_daya_id: tujuan, daerah: h.daerah, tahun: h.tahun, harga: h.harga }))))
  const perPustaka = new Map<string, AhspLengkap[]>()
  for (const a of await daftarAhsp()) if (a.komponen.some((k) => k.sumber_daya_id === asal)) perPustaka.set(a.pustaka_id, [...(perPustaka.get(a.pustaka_id) ?? []), a])
  for (const [pustakaId, daftar] of perPustaka) {
    cek(await supabase.rpc('impor_ahsp', { p_pustaka: pustakaId, p: daftar.map((a) => ({ kode: a.kode, uraian: a.uraian, satuan: a.satuan, komponen: gantiKomponen(a.komponen, asal, tujuan) })) }))
  }
  await hapusSumberDaya(asal)
}

/** Komponen analisa setelah `asal` diganti `tujuan`; koefisien keduanya dijumlah. */
export function gantiKomponen(komponen: Pick<AhspKomponen, 'sumber_daya_id' | 'koefisien'>[], asal: string, tujuan: string): { sumber_daya_id: string; koefisien: string }[] {
  const hasil = new Map<string, bigint>()
  for (const k of komponen) {
    const id = k.sumber_daya_id === asal ? tujuan : k.sumber_daya_id
    hasil.set(id, (hasil.get(id) ?? 0n) + (desDb(k.koefisien) ?? 0n))
  }
  return [...hasil].map(([sumber_daya_id, koef]) => ({ sumber_daya_id, koefisien: keTeksDb(koef) }))
}

export async function imporAhsp(data: AhspImpor[], pustakaId: string) {
  cek(await supabase.rpc('impor_ahsp', {
    p: data.map((a) => ({ ...a, komponen: a.komponen.map((k) => ({ kode_sumber_daya: k.kode_sumber_daya, koefisien: keTeksDb(k.koefisien) })) })),
    p_pustaka: pustakaId,
  }))
}

export async function daftarPustaka(): Promise<Pustaka[]> {
  const r = await supabase.from('pustaka').select('*').order('jenis').order('nama')
  return cek<Pustaka[]>(r)
}

export async function buatPustaka(kantorId: string, nama: string): Promise<Pustaka> {
  const r = await supabase.from('pustaka').insert({ kantor_id: kantorId, nama, jenis: 'acuan' }).select('*').single()
  return cek<Pustaka>(r)
}

export const usePustaka = () => useQuery({ queryKey: ['pustaka'], queryFn: daftarPustaka })

export const useSumberDaya = () => useQuery({ queryKey: ['sumber_daya'], queryFn: daftarSumberDaya })
export const useHargaDasar = (daerah: string, tahun: number) =>
  useQuery({ queryKey: ['harga_dasar', daerah, tahun], queryFn: () => daftarHargaDasar(daerah, tahun), enabled: !!daerah && !!tahun })
export const useDaerahTahun = () => useQuery({ queryKey: ['harga_dasar', 'daerah'], queryFn: daftarDaerahTahun })
export const useAhsp = () => useQuery({ queryKey: ['ahsp'], queryFn: daftarAhsp })
export function useBolehKelolaPustaka(): boolean {
  const q = useQuery({
    queryKey: ['boleh_kelola_pustaka'],
    queryFn: async () => cek<boolean>(await supabase.rpc('boleh_kelola_pustaka')),
  })
  return q.data === true
}
