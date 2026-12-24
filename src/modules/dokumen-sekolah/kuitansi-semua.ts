// Semua kuitansi pengeluaran dalam satu berkas Excel (satu lembar per kuitansi, urut tanggal).
import type { PejabatProyek, Proyek } from '../../lib/db-types'
import type { Trx } from '../keuangan/keuangan-core'
import { denganNomor } from '../keuangan/kuitansi-core'
import { kuitansiKeExcel } from './excel-sekolah'
import { susunKuitansi } from './susun'

export async function semuaKuitansiKeExcel(proyek: Proyek, pejabat: PejabatProyek[], transaksi: Trx[]) {
  const keluar = denganNomor(transaksi).filter((t) => t.jenis === 'keluar').sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id.localeCompare(b.id))
  return kuitansiKeExcel(keluar.map((t) => susunKuitansi({ proyek, pejabat, nomorBuku: t.nomor_bukti, trx: t })))
}
