import { Route, Routes } from 'react-router-dom'
import { AuthGate } from './auth/AuthGate'
import { HalamanMasuk } from './auth/HalamanMasuk'
import { AppShell } from './layout/AppShell'
import { DaftarProyek } from './modules/proyek/DaftarProyek'
import { lazy, Suspense } from 'react'
import { HalamanProyekBaru } from './modules/proyek/HalamanProyek'
import { HalamanMenuProyek } from './modules/proyek/HalamanMenuProyek'
import { HalamanInfoProyek } from './modules/proyek/HalamanInfoProyek'
import { HalamanPbj } from './modules/pbj/HalamanPbj'
import { HalamanCetakPbj } from './modules/dokumen/CetakPbj'
import { HalamanCetakLpj } from './modules/dokumen/CetakLpj'
import { HalamanLogistik } from './modules/logistik/HalamanLogistik'
import { HalamanCetakBoq, HalamanCetakKerusakan, HalamanCetakRks, HalamanCetakRpd, HalamanCetakRpdMingguan } from './modules/dokumen/CetakPerencanaan'
import { HalamanKerusakan } from './modules/perencanaan/HalamanKerusakan'

const HalamanPetaFoto = lazy(() => import('./modules/pengawasan/HalamanPetaFoto'))
import { HalamanAnggota } from './modules/tim/HalamanAnggota'
import { HalamanPapanNama } from './modules/dokumen/PapanNama'
import { HalamanPustaka } from './modules/ahsp-rab/HalamanPustaka'
import { HalamanRab } from './modules/ahsp-rab/HalamanRab'
import { HalamanGaleri } from './modules/pengawasan/HalamanGaleri'
import { HalamanKebutuhan } from './modules/ahsp-rab/HalamanKebutuhan'
import { HalamanCetakKebutuhan, HalamanCetakRab } from './modules/dokumen/CetakRab'
import {
  HalamanCetakBulanan, HalamanCetakHarian, HalamanCetakKurvaS, HalamanCetakMc0, HalamanCetakMingguan, HalamanCetakMingguanFasilitator, HalamanCetakPendahuluan,
} from './modules/dokumen/CetakPengawasan'
import { HalamanHarian } from './modules/pengawasan/HalamanHarian'
import { HalamanJadwal } from './modules/pengawasan/HalamanJadwal'
import { HalamanMc0 } from './modules/pengawasan/HalamanMc0'
import { HalamanLaporan } from './modules/pengawasan/HalamanLaporan'
import { HalamanKeuangan } from './modules/keuangan/HalamanKeuangan'
import { HalamanCco } from './modules/cco/HalamanCco'
import { HalamanCetakAkhir100, HalamanCetakCco, HalamanCetakKemajuan50 } from './modules/dokumen/CetakLanjutan'
import { HalamanCetakBast, HalamanCetakKemajuanSekolah, HalamanCetakKuitansi, HalamanCetakPendahuluanSekolah } from './modules/dokumen-sekolah/CetakSekolah'
import {
  HalamanCetakAktual, HalamanCetakAnggaran, HalamanCetakBuku, HalamanCetakBukti, HalamanCetakDanaMasuk, HalamanCetakKeuanganHub,
  HalamanCetakMaterial, HalamanCetakTransport, HalamanCetakUpah,
} from './modules/dokumen/CetakKeuangan'

function BelumAda({ judul }: { judul: string }) {
  return <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{judul}</p>
}

export default function App() {
  return (
    <Routes>
      <Route path="/masuk" element={<HalamanMasuk />} />
      <Route
        path="*"
        element={
          <AuthGate>
            <AppShell>
              <Routes>
                <Route path="/" element={<DaftarProyek />} />
                <Route path="/proyek/baru" element={<HalamanProyekBaru />} />
                <Route path="/proyek/:id" element={<HalamanMenuProyek />} />
                <Route path="/proyek/:id/info" element={<HalamanInfoProyek />} />
                <Route path="/proyek/:id/pbj" element={<HalamanPbj />} />
                <Route path="/proyek/:id/logistik" element={<HalamanLogistik />} />
                <Route path="/proyek/:id/pbj/:pbjId" element={<HalamanPbj />} />
                <Route path="/proyek/:id/pbj/:pbjId/cetak/:dok" element={<HalamanCetakPbj />} />
                <Route path="/proyek/:id/keuangan/cetak/lpj" element={<HalamanCetakLpj />} />
                <Route path="/proyek/:id/cetak/boq" element={<HalamanCetakBoq />} />
                <Route path="/proyek/:id/cetak/rpd" element={<HalamanCetakRpd />} />
                <Route path="/proyek/:id/cetak/rpd-mingguan" element={<HalamanCetakRpdMingguan />} />
                <Route path="/proyek/:id/cetak/rks" element={<HalamanCetakRks />} />
                <Route path="/proyek/:id/cetak/kerusakan" element={<HalamanCetakKerusakan />} />
                <Route path="/proyek/:id/kerusakan" element={<HalamanKerusakan />} />
                <Route path="/anggota" element={<HalamanAnggota />} />
                <Route path="/pustaka" element={<HalamanPustaka />} />
                <Route path="/pustaka/:pustakaId" element={<HalamanPustaka />} />
                <Route path="/proyek/:id/rab" element={<HalamanRab />} />
                <Route path="/proyek/:id/kebutuhan" element={<HalamanKebutuhan />} />
                <Route path="/proyek/:id/galeri" element={<HalamanGaleri />} />
                <Route path="/proyek/:id/galeri/peta" element={<Suspense fallback={<div className="card animate-pulse h-40" aria-label="Memuat peta" />}><HalamanPetaFoto /></Suspense>} />
                <Route path="/proyek/:id/cetak/rab" element={<HalamanCetakRab />} />
                <Route path="/proyek/:id/cetak/kebutuhan" element={<HalamanCetakKebutuhan />} />
                <Route path="/proyek/:id/cetak/papan-nama" element={<HalamanPapanNama />} />
                <Route path="/proyek/:id/harian" element={<HalamanHarian />} />
                <Route path="/proyek/:id/jadwal" element={<HalamanJadwal />} />
                <Route path="/proyek/:id/mc0" element={<HalamanMc0 />} />
                <Route path="/proyek/:id/laporan" element={<HalamanLaporan />} />
                <Route path="/proyek/:id/cetak/harian/:tanggal" element={<HalamanCetakHarian />} />
                <Route path="/proyek/:id/cetak/mingguan/:minggu" element={<HalamanCetakMingguan />} />
                <Route path="/proyek/:id/cetak/mingguan/:minggu/fasilitator" element={<HalamanCetakMingguanFasilitator />} />
                <Route path="/proyek/:id/cetak/bulanan/:bulan" element={<HalamanCetakBulanan />} />
                <Route path="/proyek/:id/cetak/kurva-s" element={<HalamanCetakKurvaS />} />
                <Route path="/proyek/:id/cetak/mc0" element={<HalamanCetakMc0 />} />
                <Route path="/proyek/:id/cetak/pendahuluan" element={<HalamanCetakPendahuluan />} />
                <Route path="/proyek/:id/keuangan" element={<HalamanKeuangan />} />
                <Route path="/proyek/:id/cco" element={<HalamanCco />} />
                <Route path="/proyek/:id/cetak/cco/:ccoId" element={<HalamanCetakCco />} />
                <Route path="/proyek/:id/cetak/kemajuan-50" element={<HalamanCetakKemajuan50 />} />
                <Route path="/proyek/:id/cetak/akhir-100" element={<HalamanCetakAkhir100 />} />
                <Route path="/proyek/:id/cetak/sekolah/pendahuluan" element={<HalamanCetakPendahuluanSekolah />} />
                <Route path="/proyek/:id/cetak/sekolah/kemajuan" element={<HalamanCetakKemajuanSekolah />} />
                <Route path="/proyek/:id/cetak/sekolah/bast/:pihak" element={<HalamanCetakBast />} />
                <Route path="/proyek/:id/keuangan/cetak/kuitansi/:trxId" element={<HalamanCetakKuitansi />} />
                <Route path="/proyek/:id/keuangan/cetak" element={<HalamanCetakKeuanganHub />} />
                <Route path="/proyek/:id/keuangan/cetak/buku/:jenis/:bulan" element={<HalamanCetakBuku />} />
                <Route path="/proyek/:id/keuangan/cetak/bukti/:trxId" element={<HalamanCetakBukti />} />
                <Route path="/proyek/:id/keuangan/cetak/dana-masuk/:trxId" element={<HalamanCetakDanaMasuk />} />
                <Route path="/proyek/:id/keuangan/cetak/transport/:transportId" element={<HalamanCetakTransport />} />
                <Route path="/proyek/:id/keuangan/cetak/upah/:bulan" element={<HalamanCetakUpah />} />
                <Route path="/proyek/:id/keuangan/cetak/material" element={<HalamanCetakMaterial />} />
                <Route path="/proyek/:id/keuangan/cetak/anggaran" element={<HalamanCetakAnggaran />} />
                <Route path="/proyek/:id/keuangan/cetak/aktual" element={<HalamanCetakAktual />} />
                <Route path="*" element={<BelumAda judul="Halaman tidak ditemukan." />} />
              </Routes>
            </AppShell>
          </AuthGate>
        }
      />
    </Routes>
  )
}
