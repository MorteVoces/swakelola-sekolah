import { useQuery } from '@tanstack/react-query'
import { ambilSemua } from '../../lib/ambil-semua'
import { supabase } from '../../lib/supabase'
import type { JenisTenaga } from '../pengawasan/progres-core'
import type { HariKerja, JenisPajak, Pajak, Pekerja, Trx } from './keuangan-core'

const cek = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}

export interface MaterialMutasi { id: string; proyek_id: string; tanggal: string; nama: string; satuan: string; jenis: 'masuk' | 'keluar'; volume: number; keterangan: string; nomor_bpb: string
  /** Paket PBJ asalnya, bila dimasukkan dari halaman PBJ. */
  pbj_id?: string | null
}
export interface Transport { id: string; proyek_id: string; tanggal: string; kegiatan: string; nominal_per_orang: number }
export interface TransportPenerima { id: string; transport_id: string; nama: string; jabatan: string }
export interface Pelaksana { id: string; proyek_id: string; nama: string; plafon: number }
export interface Aktual { id: string; proyek_id: string; pelaksana_id: string; tanggal: string; uraian: string; kategori: string; nominal: number }

export interface DataKeuangan {
  transaksi: Trx[]
  pajak: Pajak[]
  pekerja: Pekerja[]
  hariKerja: HariKerja[]
  material: MaterialMutasi[]
  transport: Transport[]
  penerima: TransportPenerima[]
  pelaksana: Pelaksana[]
  aktual: Aktual[]
}

/** Urutan baca berhalaman harus unik (diakhiri kunci primer), kalau tidak baris bisa dobel/hilang antar halaman. */
export const URUT_KEUANGAN: Record<string, string[]> = {
  transaksi: ['tanggal', 'id'], transaksi_pajak: ['id'], pekerja: ['nama', 'id'], hari_kerja: ['tanggal', 'pekerja_id'],
  material_mutasi: ['tanggal', 'dibuat_pada', 'id'], transport: ['tanggal', 'id'], transport_penerima: ['id'], pelaksana: ['nama', 'id'],
  pengeluaran_aktual: ['tanggal', 'id'],
}
const semua = <T>(tabel: string, proyekId: string) =>
  ambilSemua<T>((a, z) => URUT_KEUANGAN[tabel].reduce((q, k) => q.order(k), supabase.from(tabel).select('*').eq('proyek_id', proyekId)).range(a, z))
const angka = <T extends object>(rows: T[], ...kolom: (keyof T)[]) =>
  rows.map((r) => ({ ...r, ...Object.fromEntries(kolom.map((k) => [k, Number(r[k])])) }) as T)

export async function ambilKeuangan(proyekId: string): Promise<DataKeuangan> {
  const [transaksi, pajak, pekerja, hariKerja, material, transport, penerima, pelaksana, aktual] = await Promise.all([
    semua<Trx>('transaksi', proyekId),
    semua<Pajak>('transaksi_pajak', proyekId),
    semua<Pekerja>('pekerja', proyekId),
    semua<HariKerja>('hari_kerja', proyekId),
    semua<MaterialMutasi>('material_mutasi', proyekId),
    semua<Transport>('transport', proyekId),
    semua<TransportPenerima>('transport_penerima', proyekId),
    semua<Pelaksana>('pelaksana', proyekId),
    semua<Aktual>('pengeluaran_aktual', proyekId),
  ])
  return {
    transaksi: angka(transaksi, 'nominal'), pajak: angka(pajak, 'nominal'), pekerja: angka(pekerja, 'upah_harian'),
    hariKerja: angka(hariKerja, 'hari'), material: angka(material, 'volume'), transport: angka(transport, 'nominal_per_orang'),
    penerima, pelaksana: angka(pelaksana, 'plafon'), aktual: angka(aktual, 'nominal'),
  }
}

/** Transaksi saja, untuk ringkasan di daftar proyek. */
export const ambilTransaksi = async (proyekId: string) => angka(await semua<Trx>('transaksi', proyekId), 'nominal')

export const useKeuangan = (proyekId: string) => useQuery({ queryKey: ['keuangan', proyekId], queryFn: () => ambilKeuangan(proyekId) })

/** Mutasi material Logistik saja (dibaca pengawas di laporan harian/mingguan tanpa memuat seluruh keuangan). */
export const ambilMaterialMutasi = async (proyekId: string) => angka(await semua<MaterialMutasi>('material_mutasi', proyekId), 'volume')
export const useMaterialMutasi = (proyekId: string) =>
  useQuery({ queryKey: ['keuangan', proyekId, 'material_mutasi'], queryFn: () => ambilMaterialMutasi(proyekId) })

export interface TrxSimpan extends Omit<Trx, 'id'> {
  id?: string
  proyek_id: string
  pajak: { jenis: JenisPajak; nominal: number; disetor_pada: string | null }[]
}
export async function simpanTransaksi(t: TrxSimpan) {
  cek(await supabase.rpc('simpan_transaksi', { p: t }))
}
const hapusDari = (tabel: string) => async (id: string) => {
  const r = await supabase.from(tabel).delete().eq('id', id).select('id')
  if (!cek<unknown[]>(r).length) throw new Error('Tidak terhapus: Anda tidak berhak')
}
export const hapusTransaksi = hapusDari('transaksi')
export const hapusPekerja = hapusDari('pekerja')
export const hapusMaterial = hapusDari('material_mutasi')
export const hapusTransport = hapusDari('transport')
export const hapusAktual = hapusDari('pengeluaran_aktual')

const tambah = (tabel: string) => async (isi: Record<string, unknown>) => {
  const r = await supabase.from(tabel).insert(isi).select('id').single()
  return cek<{ id: string }>(r).id
}
export const tambahPekerja = (p: { proyek_id: string; nama: string; jenis: JenisTenaga; upah_harian: number }) => tambah('pekerja')(p)
export const tambahMaterial = (m: Omit<MaterialMutasi, 'id'>) => tambah('material_mutasi')({ ...m })
/** Beberapa mutasi sekaligus (semua tersimpan atau tidak sama sekali). */
export async function tambahMaterialBanyak(rows: Omit<MaterialMutasi, 'id'>[]) {
  cek(await supabase.from('material_mutasi').insert(rows).select('id'))
}
export async function ubahMaterial(id: string, m: Omit<MaterialMutasi, 'id' | 'proyek_id' | 'pbj_id'>) {
  const r = await supabase.from('material_mutasi').update(m).eq('id', id).select('id')
  if (!cek<unknown[]>(r).length) throw new Error('Tidak tersimpan: mutasi sudah dihapus atau Anda tidak berhak')
}
export const tambahPelaksana = (p: Omit<Pelaksana, 'id'>) => tambah('pelaksana')({ ...p })
export const tambahAktual = (a: Omit<Aktual, 'id'>) => tambah('pengeluaran_aktual')({ ...a })

export async function tambahTransport(t: Omit<Transport, 'id'>, penerima: { nama: string; jabatan: string }[]) {
  const id = await tambah('transport')({ ...t })
  if (penerima.length) cek(await supabase.from('transport_penerima').insert(penerima.map((p) => ({ ...p, transport_id: id, proyek_id: t.proyek_id }))).select('id'))
}

export async function setHariKerja(pekerjaId: string, proyekId: string, tanggal: string, hari: number | null) {
  if (hari === null) cek(await supabase.from('hari_kerja').delete().eq('pekerja_id', pekerjaId).eq('tanggal', tanggal))
  else cek(await supabase.from('hari_kerja').upsert({ pekerja_id: pekerjaId, proyek_id: proyekId, tanggal, hari }).select('pekerja_id'))
}
