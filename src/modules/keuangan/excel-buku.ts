// Ekspor buku kas (BKU, kas tunai, bank, pajak) ke .xlsx dengan rumus saldo berjalan & jumlah.
import type { Buku } from './keuangan-core'

const muatExcel = async () => (await import('exceljs')).default
const SINGKAT: Record<string, string> = { 'BUKU KAS UMUM': 'BKU', 'BUKU PEMBANTU KAS TUNAI': 'Kas Tunai', 'BUKU PEMBANTU BANK': 'Bank', 'BUKU PEMBANTU PAJAK': 'Pajak' }

export async function bukuKeExcel(o: { judul: string; periode: string; sekolah: string; npsn: string; buku: Buku
  ttd?: { tempatTanggal: string; kolom: { judul: string; nama: string; nip: string }[] }
}): Promise<ArrayBuffer> {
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
  if (o.ttd) {
    const t = jml.number + 2
    ws.getCell(`E${t}`).value = o.ttd.tempatTanggal
    o.ttd.kolom.forEach((k, i) => {
      const kol = ['B', 'E'][i]
      if (!kol) return
      ws.getCell(`${kol}${t + 1}`).value = k.judul
      ws.getCell(`${kol}${t + 5}`).value = k.nama || '(..............................)'
      ws.getCell(`${kol}${t + 5}`).font = { bold: true, underline: true }
      if (k.nip) ws.getCell(`${kol}${t + 6}`).value = `NIP ${k.nip}`
    })
  }
  return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const SINGKAT_BULAN = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES']

/**
 * Buku bank format klien (BUKU BANK.xlsx): satu lembar per bulan, kolom No/Tanggal/Uraian/No. Bukti/Debet/Kredit/Saldo,
 * baris nomor kolom 1-7, baris pertama "Saldo awal" (dari jumlah lembar sebelumnya), jumlah, lalu tanda tangan.
 */
export async function bukuBankKeExcel(o: {
  bulan: { bulan: string; buku: Buku }[]
  pejabat: { kepala_sekolah?: string; ketua_p2sp?: string; bendahara?: string; nip_kepala?: string | null; nip_bendahara?: string | null }
  jabatanKepala: string
}): Promise<ArrayBuffer> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  const tipis = { style: 'thin' as const }
  const garis = { top: tipis, left: tipis, bottom: tipis, right: tipis }
  let sebelum: { nama: string; sel: string; nilai: number } | null = null
  for (const { bulan, buku } of o.bulan) {
    const [y, m] = bulan.split('-').map(Number)
    const nama = `${SINGKAT_BULAN[m - 1]} ${y}`
    const ws = wb.addWorksheet(nama, { pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
    ws.columns = [{ width: 5.7 }, { width: 14 }, { width: 42 }, { width: 14 }, { width: 18 }, { width: 18 }, { width: 18 }]
    ws.mergeCells('A1:G1'); ws.mergeCells('A2:G2')
    ws.getCell('A1').value = 'BUKU BANK'
    ws.getCell('A1').font = { bold: true, size: 13 }
    ws.getCell('A2').value = `Bulan ${BULAN[m - 1]} ${y}`
    for (const a of ['A1', 'A2']) ws.getCell(a).alignment = { horizontal: 'center' }
    const kepala = ws.getRow(4)
    kepala.values = ['No', 'Tanggal', 'Uraian', 'No. Bukti', 'Debet/ Penerimaan (Rp.)', 'Kredit/ Pengeluaran (Rp)', 'Saldo']
    kepala.font = { bold: true }
    ws.getRow(5).values = [1, 2, 3, 4, 5, 6, 7]
    for (const r of [4, 5]) for (let k = 1; k <= 7; k++) {
      const c = ws.getRow(r).getCell(k)
      c.border = garis
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    }
    const awal = ws.getRow(6)
    awal.values = [1, '', 'Saldo awal', '', null, null, null]
    awal.getCell(5).value = sebelum ? { formula: `'${sebelum.nama}'!${sebelum.sel}`, result: sebelum.nilai } : buku.saldoAwal
    awal.getCell(7).value = { formula: 'E6-F6', result: buku.saldoAwal }
    let r = 7
    for (const b of buku.baris) {
      const row = ws.getRow(r)
      const [ty, tm, td] = b.tanggal.split('-')
      row.values = [r - 5, `${td}/${tm}/${ty}`, b.uraian, b.nomor_bukti, b.debet || null, b.kredit || null, null]
      row.getCell(7).value = { formula: `G${r - 1}+E${r}-F${r}`, result: b.saldo }
      r++
    }
    const jml = ws.getRow(r)
    ws.mergeCells(`A${r}:D${r}`)
    jml.getCell(1).value = 'Jumlah'
    jml.getCell(1).alignment = { horizontal: 'center' }
    jml.getCell(5).value = { formula: `SUM(E6:E${r - 1})`, result: buku.saldoAwal + buku.totalDebet }
    jml.getCell(6).value = { formula: `SUM(F6:F${r - 1})`, result: buku.totalKredit }
    jml.getCell(7).value = { formula: `E${r}-F${r}`, result: buku.saldoAkhir }
    jml.font = { bold: true }
    for (let i = 6; i <= r; i++) for (let k = 1; k <= 7; k++) {
      const c = ws.getRow(i).getCell(k)
      c.border = garis
      if (k >= 5) c.numFmt = '#,##0'
      if (k <= 2 && i < r) c.alignment = { horizontal: 'center' }
    }
    // Tanda tangan: Mengetahui Kepala Sekolah | Ketua P2SP | Bendahara P2SP (nama dari data pejabat proyek)
    const t = r + 3
    ws.getCell(`B${t}`).value = 'Mengetahui,'
    ws.getCell(`B${t + 1}`).value = o.jabatanKepala
    ws.getCell(`D${t + 1}`).value = 'Ketua P2SP'
    ws.getCell(`F${t + 1}`).value = 'Bendahara P2SP'
    ws.getCell(`B${t + 5}`).value = o.pejabat.kepala_sekolah || '(..............................)'
    ws.getCell(`D${t + 5}`).value = o.pejabat.ketua_p2sp || '(..............................)'
    ws.getCell(`F${t + 5}`).value = o.pejabat.bendahara || '(..............................)'
    for (const a of [`B${t + 5}`, `D${t + 5}`, `F${t + 5}`]) ws.getCell(a).font = { bold: true, underline: true }
    ws.getCell(`B${t + 6}`).value = `NIP ${o.pejabat.nip_kepala ?? ''}`.trim()
    ws.getCell(`F${t + 6}`).value = `NIP ${o.pejabat.nip_bendahara ?? ''}`.trim()
    sebelum = { nama, sel: `G${r}`, nilai: buku.saldoAkhir }
  }
  return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>
}
