// Ringkasan lintas proyek (murni). Semua angka dari buku sumber: RAB, laporan harian, transaksi.
export interface CekDokumen { kunci: string; label: string; selesai: boolean }

export function statusDokumen(o: {
  statusRab: 'draf' | 'disahkan'
  adaJadwal: boolean
  adaMc0: boolean
  jumlahHarian: number
  adaDanaMasuk: boolean
  fotoTahap: string[]
  progresFisik: number
  ccoUsulan: number
}): { daftar: CekDokumen[]; persen: number } {
  const daftar: CekDokumen[] = [
    { kunci: 'rab', label: 'RAB disahkan', selesai: o.statusRab === 'disahkan' },
    { kunci: 'jadwal', label: 'Jadwal & kurva S', selesai: o.adaJadwal },
    { kunci: 'mc0', label: 'BA MC 0%', selesai: o.adaMc0 },
    { kunci: 'foto0', label: 'Foto 0%', selesai: o.fotoTahap.includes('nol') },
    { kunci: 'dana', label: 'Dana masuk tercatat', selesai: o.adaDanaMasuk },
    { kunci: 'harian', label: 'Laporan harian berjalan', selesai: o.jumlahHarian > 0 },
    { kunci: 'lap50', label: 'Laporan 50%', selesai: o.progresFisik >= 50 && o.fotoTahap.includes('lima_puluh') },
    { kunci: 'lap100', label: 'Laporan 100%', selesai: o.progresFisik >= 100 && o.fotoTahap.includes('seratus') },
    { kunci: 'cco', label: 'Tidak ada CCO tertunda', selesai: o.ccoUsulan === 0 },
  ]
  return { daftar, persen: Math.round((daftar.filter((d) => d.selesai).length / daftar.length) * 100) }
}

export function arusKas(trx: { jenis: 'masuk' | 'keluar' | 'pindah'; nominal: number }[]) {
  const masuk = trx.filter((t) => t.jenis === 'masuk').reduce((s, t) => s + t.nominal, 0)
  const keluar = trx.filter((t) => t.jenis === 'keluar').reduce((s, t) => s + t.nominal, 0)
  return { masuk, keluar, saldo: masuk - keluar }
}

const selisihHari = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
/** Batas hari tanpa laporan/foto sebelum diberi tanda. */
export const BATAS_SEPI = { harian: 3, foto: 7 }

/** Tanda untuk Team Leader: proyek terlambat dari rencana, lewat batas waktu, atau sepi laporan/foto selama pelaksanaan. */
export function peringatanProyek(o: {
  hariIni: string; mulai: string | null; selesai: string | null; deviasi: number; progres: number
  harianTerakhir: string | null; fotoTerakhir: string | null
}): string[] {
  if (!o.mulai || o.hariIni < o.mulai || o.progres >= 100) return []
  const p: string[] = []
  const fmt = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 })
  if (o.selesai && o.hariIni > o.selesai) p.push(`Melewati batas waktu, progres ${fmt(o.progres)}%`)
  else if (o.deviasi < -5) p.push(`Terlambat ${fmt(-o.deviasi)}% dari rencana`)
  const berjalan = !o.selesai || o.hariIni <= o.selesai
  if (berjalan) {
    if (!o.harianTerakhir) { if (selisihHari(o.mulai, o.hariIni) > BATAS_SEPI.harian) p.push('Belum ada laporan harian') }
    else if (selisihHari(o.harianTerakhir, o.hariIni) > BATAS_SEPI.harian) p.push(`${selisihHari(o.harianTerakhir, o.hariIni)} hari tanpa laporan harian`)
    const acuanFoto = o.fotoTerakhir ?? o.mulai
    if (selisihHari(acuanFoto, o.hariIni) > BATAS_SEPI.foto) p.push(o.fotoTerakhir ? `${selisihHari(o.fotoTerakhir, o.hariIni)} hari tanpa foto baru` : 'Belum ada foto')
  }
  return p
}

/** Progres fisik per menu RAB: rata-rata progres item tertimbang bobot (0 bila menu tanpa bobot). */
export function progresPerMenu(menu: { id: string; nama: string; urutan: number }[], item: { menu_id: string; bobot: number; progres: number }[]) {
  return [...menu].sort((a, b) => a.urutan - b.urutan).map((m) => {
    const xs = item.filter((i) => i.menu_id === m.id)
    const bobot = xs.reduce((s, i) => s + i.bobot, 0)
    return { id: m.id, nama: m.nama, progres: bobot > 0 ? Math.round((xs.reduce((s, i) => s + i.bobot * i.progres, 0) / bobot) * 100) / 100 : 0 }
  })
}
