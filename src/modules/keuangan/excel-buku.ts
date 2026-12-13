// Ekspor buku kas (BKU, kas tunai, bank, pajak) ke .xlsx dengan rumus saldo berjalan & jumlah.
import type { Buku } from './keuangan-core'

const muatExcel = async () => (await import('exceljs')).default
const SINGKAT: Record<string, string> = { 'BUKU KAS UMUM': 'BKU', 'BUKU PEMBANTU KAS TUNAI': 'Kas Tunai', 'BUKU PEMBANTU BANK': 'Bank', 'BUKU PEMBANTU PAJAK': 'Pajak' }

export async function bukuKeExcel(o: { judul: string; periode: string; sekolah: string; npsn: string; buku: Buku }): Promise<ArrayBuffer> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  const ws = wb.addWorksheet(`${SINGKAT[o.judul] ?? 'Buku'} ${o.periode}`.slice(0, 31))
  ws.columns = [{ width: 13 }, { width: 14 }, { width: 52 }, { width: 16 }, { width: 16 }, { width: 18 }]
  ws.addRow([o.judul]).font = { bold: true, size: 13 }
  ws.addRow([`Bulan ${o.periode}`])
  ws.addRow([`${o.sekolah} · NPSN ${o.npsn}`])
  ws.addRow([])
  const kepala = ws.addRow(['Tanggal', 'No. bukti', 'Uraian', 'Debet (Rp)', 'Kredit (Rp)', 'Saldo (Rp)'])
  kepala.font = { bold: true }
  kepala.eachCell((c) => { c.border = { bottom: { style: 'thin' } } })
  const awal = ws.addRow(['', '', 'Saldo awal', null, null, o.buku.saldoAwal])
  const mulai = awal.number + 1
  for (const b of o.buku.baris) {
    const r = ws.addRow([b.tanggal, b.nomor_bukti, b.uraian, b.debet || null, b.kredit || null, null])
    r.getCell(6).value = { formula: `F${r.number - 1}+D${r.number}-E${r.number}`, result: b.saldo }
  }
  const akhir = ws.lastRow!.number
  const jml = ws.addRow(['', '', 'Jumlah', null, null, null])
  jml.font = { bold: true }
  const ada = o.buku.baris.length > 0
  jml.getCell(4).value = ada ? { formula: `SUM(D${mulai}:D${akhir})`, result: o.buku.totalDebet } : 0
  jml.getCell(5).value = ada ? { formula: `SUM(E${mulai}:E${akhir})`, result: o.buku.totalKredit } : 0
  jml.getCell(6).value = ada ? { formula: `F${akhir}`, result: o.buku.saldoAkhir } : o.buku.saldoAwal
  for (let i = awal.number; i <= jml.number; i++) for (const k of [4, 5, 6]) ws.getRow(i).getCell(k).numFmt = '#,##0'
  return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>
}
