// Ekspor buku material format klien (BUKU MATERIAL.xlsx): satu lembar per jenis material.
import { lembarUnik } from '../dokumen-sekolah/excel-sekolah'
import type { BukuMaterial } from './logistik-core'

const muatExcel = async () => (await import('exceljs')).default
const tglId = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}` }

export async function bukuMaterialKeExcel(o: {
  buku: BukuMaterial[]
  lokasi: string
  jabatanKepala: string
  pejabat: { kepala_sekolah?: string; nip_kepala?: string | null; pelaksana?: string; sekretaris?: string }
}): Promise<ArrayBuffer> {
  const Excel = await muatExcel()
  const wb = new Excel.Workbook()
  const tipis = { style: 'thin' as const }
  const garis = { top: tipis, left: tipis, bottom: tipis, right: tipis }
  const dipakai = new Set<string>()
  for (const b of o.buku) {
    const ws = wb.addWorksheet(lembarUnik(b.nama, dipakai), { pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
    ws.columns = [{ width: 5 }, { width: 14 }, { width: 17 }, { width: 13 }, { width: 8 }, { width: 13 }, { width: 8 }, { width: 22 }]
    ws.mergeCells('A1:H1'); ws.mergeCells('A2:H2')
    ws.getCell('A1').value = 'BUKU MATERIAL'
    ws.getCell('A1').font = { bold: true, size: 13 }
    ws.getCell('A1').alignment = { horizontal: 'center' }
    ws.getCell('A2').value = `Jenis Material: ${b.nama}`
    for (const r of ['A4:A5', 'B4:B5', 'C4:C5', 'H4:H5', 'D4:G4']) ws.mergeCells(r)
    ws.getCell('A4').value = 'NO'; ws.getCell('B4').value = 'TANGGAL'; ws.getCell('C4').value = 'NOMOR URUT BPB*)'
    ws.getCell('D4').value = 'MATERIAL'; ws.getCell('H4').value = 'KETERANGAN'
    ws.getCell('D5').value = 'MASUK'; ws.getCell('E5').value = 'Sat'; ws.getCell('F5').value = 'KELUAR'; ws.getCell('G5').value = 'Sat'
    let r = 6
    for (const x of b.baris) {
      ws.getRow(r).values = [x.no, tglId(x.tanggal), x.nomor_bpb || null, x.masuk, x.masuk == null ? null : b.satuan, x.keluar, x.keluar == null ? null : b.satuan, x.keterangan || null]
      r++
    }
    const jml = ws.getRow(r)
    jml.getCell(1).value = 'Jumlah'
    ws.mergeCells(`A${r}:C${r}`)
    jml.getCell(4).value = b.masuk; jml.getCell(5).value = b.satuan; jml.getCell(6).value = b.keluar; jml.getCell(7).value = b.satuan
    const sisa = ws.getRow(r + 1)
    sisa.getCell(1).value = 'Sisa'
    ws.mergeCells(`A${r + 1}:C${r + 1}`)
    sisa.getCell(4).value = b.sisa; sisa.getCell(5).value = b.satuan
    for (const n of [r, r + 1]) ws.getRow(n).font = { bold: true }
    for (let i = 4; i <= r + 1; i++) for (let k = 1; k <= 8; k++) {
      const c = ws.getRow(i).getCell(k)
      c.border = garis
      if (i <= 5) { c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; c.font = { bold: true } }
      else if ([4, 6].includes(k)) c.numFmt = typeof c.value === 'number' && !Number.isInteger(c.value) ? '#,##0.####' : '#,##0'
      else if (k <= 3 || k === 5 || k === 7) c.alignment = { horizontal: 'center' }
    }
    const t = r + 3
    ws.getCell(`A${t}`).value = 'catatan'
    ws.getCell(`A${t + 1}`).value = 'BPB : Buku Penerimaan Barang'
    ws.getCell(`B${t + 3}`).value = 'Mengetahui,'
    if (o.lokasi) ws.getCell(`G${t + 3}`).value = `${o.lokasi}, ……………`
    ws.getCell(`B${t + 4}`).value = o.jabatanKepala
    ws.getCell(`D${t + 4}`).value = 'Pelaksana'
    ws.getCell(`G${t + 4}`).value = 'Sekretaris/Logistik'
    ws.getCell(`B${t + 9}`).value = o.pejabat.kepala_sekolah || '(..............................)'
    ws.getCell(`D${t + 9}`).value = o.pejabat.pelaksana || '(..............................)'
    ws.getCell(`G${t + 9}`).value = o.pejabat.sekretaris || '(..............................)'
    for (const a of [`B${t + 9}`, `D${t + 9}`, `G${t + 9}`]) ws.getCell(a).font = { bold: true, underline: true }
    ws.getCell(`B${t + 10}`).value = `NIP ${o.pejabat.nip_kepala ?? ''}`.trim()
  }
  if (!o.buku.length) wb.addWorksheet('Buku material').getCell('A1').value = 'Belum ada mutasi material.'
  return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>
}
