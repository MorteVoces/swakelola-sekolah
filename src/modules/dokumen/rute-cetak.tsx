// Semua dokumen cetak (A4) dalam satu daftar: dipakai rute aplikasi dan halaman bundel (beberapa dokumen dicetak sekaligus).
import type { ReactElement } from 'react'
import { HalamanCetakPbj } from './CetakPbj'
import { HalamanCetakLpj } from './CetakLpj'
import { HalamanCetakBoq, HalamanCetakKerusakanLama, HalamanCetakRks, HalamanCetakRpd, HalamanCetakRpdMingguan } from './CetakPerencanaan'
import { HalamanCetakKerusakan } from './CetakKerusakan'
import { HalamanPapanNama } from './PapanNama'
import { HalamanCetakKebutuhan, HalamanCetakRab } from './CetakRab'
import { HalamanCetakBulanan, HalamanCetakHarian, HalamanCetakKurvaS, HalamanCetakMc0, HalamanCetakMingguan, HalamanCetakMingguanFasilitator, HalamanCetakPendahuluan } from './CetakPengawasan'
import { HalamanCetakAkhir100, HalamanCetakCco, HalamanCetakKemajuan50 } from './CetakLanjutan'
import { HalamanCetakDaftarIsi, HalamanCetakFoto, HalamanCetakPengantar, HalamanCetakPengesahan, HalamanCetakRekapBahan, HalamanCetakSampul } from './CetakPelengkap'
import { HalamanCetakBast, HalamanCetakKemajuanSekolah, HalamanCetakKuitansi, HalamanCetakPendahuluanSekolah, HalamanCetakSemuaKuitansi } from '../dokumen-sekolah/CetakSekolah'
import { HalamanCetakAktual, HalamanCetakAnggaran, HalamanCetakBuku, HalamanCetakBukti, HalamanCetakDaftarUpah, HalamanCetakDanaMasuk, HalamanCetakMaterial, HalamanCetakTransport, HalamanCetakUpah } from './CetakKeuangan'

export const RUTE_DOKUMEN: { pola: string; el: ReactElement }[] = [
  { pola: '/proyek/:id/pbj/:pbjId/cetak/:dok', el: <HalamanCetakPbj /> },
  { pola: '/proyek/:id/keuangan/cetak/lpj', el: <HalamanCetakLpj /> },
  { pola: '/proyek/:id/cetak/boq', el: <HalamanCetakBoq /> },
  { pola: '/proyek/:id/cetak/rpd', el: <HalamanCetakRpd /> },
  { pola: '/proyek/:id/cetak/rpd-mingguan', el: <HalamanCetakRpdMingguan /> },
  { pola: '/proyek/:id/cetak/rks', el: <HalamanCetakRks /> },
  { pola: '/proyek/:id/cetak/kerusakan', el: <HalamanCetakKerusakan /> },
  { pola: '/proyek/:id/cetak/kerusakan/:formId', el: <HalamanCetakKerusakan /> },
  { pola: '/proyek/:id/cetak/kerusakan-lama', el: <HalamanCetakKerusakanLama /> },
  { pola: '/proyek/:id/cetak/rab', el: <HalamanCetakRab /> },
  { pola: '/proyek/:id/cetak/kebutuhan', el: <HalamanCetakKebutuhan /> },
  { pola: '/proyek/:id/cetak/papan-nama', el: <HalamanPapanNama /> },
  { pola: '/proyek/:id/cetak/sampul/:jenis/:periode', el: <HalamanCetakSampul /> },
  { pola: '/proyek/:id/cetak/pengantar/:jenis/:periode', el: <HalamanCetakPengantar /> },
  { pola: '/proyek/:id/cetak/pengesahan', el: <HalamanCetakPengesahan /> },
  { pola: '/proyek/:id/cetak/daftar-isi', el: <HalamanCetakDaftarIsi /> },
  { pola: '/proyek/:id/cetak/rekap-bahan/:jenis/:periode', el: <HalamanCetakRekapBahan /> },
  { pola: '/proyek/:id/cetak/foto/:jenis/:periode', el: <HalamanCetakFoto /> },
  { pola: '/proyek/:id/cetak/harian/:tanggal', el: <HalamanCetakHarian /> },
  { pola: '/proyek/:id/cetak/mingguan/:minggu', el: <HalamanCetakMingguan /> },
  { pola: '/proyek/:id/cetak/mingguan/:minggu/fasilitator', el: <HalamanCetakMingguanFasilitator /> },
  { pola: '/proyek/:id/cetak/bulanan/:bulan', el: <HalamanCetakBulanan /> },
  { pola: '/proyek/:id/cetak/kurva-s', el: <HalamanCetakKurvaS /> },
  { pola: '/proyek/:id/cetak/mc0', el: <HalamanCetakMc0 /> },
  { pola: '/proyek/:id/cetak/pendahuluan', el: <HalamanCetakPendahuluan /> },
  { pola: '/proyek/:id/cetak/cco/:ccoId', el: <HalamanCetakCco /> },
  { pola: '/proyek/:id/cetak/kemajuan-50', el: <HalamanCetakKemajuan50 /> },
  { pola: '/proyek/:id/cetak/akhir-100', el: <HalamanCetakAkhir100 /> },
  { pola: '/proyek/:id/cetak/sekolah/pendahuluan', el: <HalamanCetakPendahuluanSekolah /> },
  { pola: '/proyek/:id/cetak/sekolah/kemajuan', el: <HalamanCetakKemajuanSekolah /> },
  { pola: '/proyek/:id/cetak/sekolah/bast/:pihak', el: <HalamanCetakBast /> },
  { pola: '/proyek/:id/keuangan/cetak/kuitansi/:trxId', el: <HalamanCetakKuitansi /> },
  { pola: '/proyek/:id/keuangan/cetak/semua-kuitansi/:bulan', el: <HalamanCetakSemuaKuitansi /> },
  { pola: '/proyek/:id/keuangan/cetak/daftar-upah/:trxId', el: <HalamanCetakDaftarUpah /> },
  { pola: '/proyek/:id/keuangan/cetak/buku/:jenis/:bulan', el: <HalamanCetakBuku /> },
  { pola: '/proyek/:id/keuangan/cetak/bukti/:trxId', el: <HalamanCetakBukti /> },
  { pola: '/proyek/:id/keuangan/cetak/dana-masuk/:trxId', el: <HalamanCetakDanaMasuk /> },
  { pola: '/proyek/:id/keuangan/cetak/transport/:transportId', el: <HalamanCetakTransport /> },
  { pola: '/proyek/:id/keuangan/cetak/upah/:bulan', el: <HalamanCetakUpah /> },
  { pola: '/proyek/:id/keuangan/cetak/material', el: <HalamanCetakMaterial /> },
  { pola: '/proyek/:id/keuangan/cetak/anggaran', el: <HalamanCetakAnggaran /> },
  { pola: '/proyek/:id/keuangan/cetak/aktual', el: <HalamanCetakAktual /> },
]
