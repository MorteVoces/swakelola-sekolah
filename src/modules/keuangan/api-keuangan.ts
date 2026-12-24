import { useQuery } from '@tanstack/react-query'
import { ambilSemua } from '../../lib/ambil-semua'
import { supabase } from '../../lib/supabase'
import type { JenisTenaga } from '../pengawasan/progres-core'
import { unggahBerkas } from '../dokumen-proyek/api-berkas'
import type { HariKerja, JenisPajak, Kas, Pajak, Pekerja, Trx } from './keuangan-core'
import type { TutupBuku } from './tutup-core'

const cek = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}

export interface MaterialMutasi { id: string; proyek_id: string; tanggal: string; nama: string; satuan: string; jenis: 'masuk' | 'keluar'; volume: number; keterangan: string; nomor_bpb: string
  /** Paket PBJ asalnya, bila dimasukkan dari halaman PBJ. */
  pbj_id?: string | null
}
export interface Transport { id: string; proyek_id: string; tanggal: string; kegiatan: string; nominal_per_orang: number
  /** Transaksi buku kas yang membayarnya; kosong = belum dicatat. */
  transaksi_id?: string | null
}
export interface TransportPenerima { id: string; transport_id: string; nama: string; jabatan: string }
export interface Pelaksana { id: string; proyek_id: string; nama: string; plafon: number }
export interface Aktual { id: string; proyek_id: string; pelaksana_id: string; tanggal: string; uraian: string; kategori: string; nominal: number }

/** Satu pembayaran upah harian: semua hari kerja dari..sampai dibayar lewat satu transaksi. */
export interface BayarUpah { id: string; proyek_id: string; dari: string; sampai: string; transaksi_id: string }
/** Berkas nota/bukti setor yang menempel pada transaksi. */
export interface Nota { id: string; transaksi_id: string; nama: string; path: string; jenis_mime: string; dibuat_oleh: string | null }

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
  bayarUpah: BayarUpah[]
  tutup: TutupBuku[]
  nota: Nota[]
}

/** Urutan baca berhalaman harus unik (diakhiri kunci primer), kalau tidak baris bisa dobel/hilang antar halaman. */
export const URUT_KEUANGAN: Record<string, string[]> = {
  transaksi: ['tanggal', 'id'], transaksi_pajak: ['id'], pekerja: ['nama', 'id'], hari_kerja: ['tanggal', 'pekerja_id'],
  material_mutasi: ['tanggal', 'dibuat_pada', 'id'], transport: ['tanggal', 'id'], transport_penerima: ['id'], pelaksana: ['nama', 'id'],
  pengeluaran_aktual: ['tanggal', 'id'], bayar_upah: ['dari', 'id'], tutup_buku: ['bulan'],
}
const semua = <T>(tabel: string, proyekId: string) =>
  ambilSemua<T>((a, z) => URUT_KEUANGAN[tabel].reduce((q, k) => q.order(k), supabase.from(tabel).select('*').eq('proyek_id', proyekId)).range(a, z))
const angka = <T extends object>(rows: T[], ...kolom: (keyof T)[]) =>
  rows.map((r) => ({ ...r, ...Object.fromEntries(kolom.map((k) => [k, Number(r[k])])) }) as T)

export async function ambilKeuangan(proyekId: string): Promise<DataKeuangan> {
  const [transaksi, pajak, pekerja, hariKerja, material, transport, penerima, pelaksana, aktual, bayarUpah, tutup, nota] = await Promise.all([
    semua<Trx>('transaksi', proyekId),
    semua<Pajak>('transaksi_pajak', proyekId),
    semua<Pekerja>('pekerja', proyekId),
    semua<HariKerja>('hari_kerja', proyekId),
    semua<MaterialMutasi>('material_mutasi', proyekId),
    semua<Transport>('transport', proyekId),
    semua<TransportPenerima>('transport_penerima', proyekId),
    semua<Pelaksana>('pelaksana', proyekId),
    semua<Aktual>('pengeluaran_aktual', proyekId),
    semua<BayarUpah>('bayar_upah', proyekId),
    semua<TutupBuku>('tutup_buku', proyekId),
    ambilSemua<Nota>((a, z) => supabase.from('berkas_proyek').select('id, transaksi_id, nama, path, jenis_mime, dibuat_oleh')
      .eq('proyek_id', proyekId).not('transaksi_id', 'is', null).order('id').range(a, z)),
  ])
  return {
    transaksi: angka(transaksi, 'nominal'), pajak: angka(pajak, 'nominal'), pekerja: angka(pekerja, 'upah_harian'),
    hariKerja: angka(hariKerja, 'hari'), material: angka(material, 'volume'), transport: angka(transport, 'nominal_per_orang'),
    penerima, pelaksana: angka(pelaksana, 'plafon'), aktual: angka(aktual, 'nominal'), bayarUpah, tutup, nota,
  }
}

/** Transaksi saja, untuk ringkasan di daftar proyek. */
export const ambilTransaksi = async (proyekId: string) => angka(await semua<Trx>('transaksi', proyekId), 'nominal')
export const ambilPajak = async (proyekId: string) => angka(await semua<Pajak>('transaksi_pajak', proyekId), 'nominal')

export const useKeuangan = (proyekId: string) => useQuery({ queryKey: ['keuangan', proyekId], queryFn: () => ambilKeuangan(proyekId) })

/** Mutasi material Logistik saja (dibaca pengawas di laporan harian/mingguan tanpa memuat seluruh keuangan). */
export const ambilMaterialMutasi = async (proyekId: string) => angka(await semua<MaterialMutasi>('material_mutasi', proyekId), 'volume')
export const useMaterialMutasi = (proyekId: string) =>
  useQuery({ queryKey: ['keuangan', proyekId, 'material_mutasi'], queryFn: () => ambilMaterialMutasi(proyekId) })

export interface TrxSimpan extends Omit<Trx, 'id'> {
  id?: string
  proyek_id: string
  pajak: { jenis: JenisPajak; nominal: number; disetor_pada: string | null; ntpn?: string }[]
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

// ---------- Daftar yang masuk buku kas ----------
/** Transaksi baru untuk sebuah daftar, atau tautan ke transaksi yang sudah terlanjur dicatat (nominal harus sama; diperiksa database). */
export type CaraBayar = ({ id: string; tanggal: string; kas: Kas; nomor_bukti: string } | { transaksi_id: string }) & { uraian: string; penerima: string }

export async function simpanTransport(t: Omit<Transport, 'transaksi_id'>, penerima: { nama: string; jabatan: string }[], bayar: CaraBayar | null) {
  cek(await supabase.rpc('simpan_transport', { p: { ...t, penerima, bayar } }))
}
export async function catatTransport(transportId: string, bayar: CaraBayar) {
  cek(await supabase.rpc('catat_transport', { p: { ...bayar, transport_id: transportId } }))
}
export async function catatUpah(o: { proyek_id: string; dari: string; sampai: string }, bayar: CaraBayar) {
  cek(await supabase.rpc('catat_upah', { p: { ...bayar, ...o } }))
}

// ---------- Tutup buku, nomor bukti, pajak, nota ----------
export async function tutupBuku(proyekId: string, bulan: string) {
  cek(await supabase.rpc('tutup_buku', { p_proyek: proyekId, p_bulan: `${bulan}-01` }))
}
export async function bukaBuku(proyekId: string, bulan: string) {
  cek(await supabase.rpc('buka_buku', { p_proyek: proyekId, p_bulan: `${bulan}-01` }))
}
export async function aturNomorBukti(proyekId: string, nomor: { id: string; nomor: string }[]) {
  cek(await supabase.rpc('atur_nomor_bukti', { p_proyek: proyekId, p: nomor }))
}
export async function setorPajak(id: string, x: { disetor_pada: string | null; ntpn: string }) {
  const r = await supabase.from('transaksi_pajak').update(x).eq('id', id).select('id')
  if (!cek<unknown[]>(r).length) throw new Error('Tidak tersimpan: pajak sudah dihapus atau Anda tidak berhak')
}
export const unggahNota = (proyekId: string, transaksiId: string, file: File, uraian: string) =>
  unggahBerkas(proyekId, file, 'administrasi', `Bukti transaksi: ${uraian}`.slice(0, 500), transaksiId)

export async function setHariKerja(pekerjaId: string, proyekId: string, tanggal: string, hari: number | null) {
  if (hari === null) cek(await supabase.from('hari_kerja').delete().eq('pekerja_id', pekerjaId).eq('tanggal', tanggal))
  else cek(await supabase.from('hari_kerja').upsert({ pekerja_id: pekerjaId, proyek_id: proyekId, tanggal, hari }).select('pekerja_id'))
}
