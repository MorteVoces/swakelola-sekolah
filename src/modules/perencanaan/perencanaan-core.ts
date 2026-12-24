// Logika murni dokumen perencanaan: RPD (rencana penggunaan dana & penarikan dana per minggu) dan RKS (rencana kerja dan syarat).
import { terbilangAngka } from '../../lib/terbilang'
import { rentangMinggu } from '../pengawasan/progres-core'
import { JENIS_PEKERJAAN, KELOMPOK_LAIN, kelompokItem } from '../ahsp-rab/kelompok-core'

export interface BarisRpd { minggu: number; mulai: string; selesai: string; bobot: number; nilai: number; kumulatif: number; kumulatifPersen: number }

/** Rencana dana per minggu dari kurva S rencana (kumulatif %) dan total RAB; total tepat sama dengan RAB. */
export function rencanaDana(rencanaKum: number[], total: number, tanggalMulai: string | null): BarisRpd[] {
  let kum = 0
  return rencanaKum.map((p, i) => {
    const bobot = Math.round((p - (i ? rencanaKum[i - 1] : 0)) * 1e4) / 1e4
    const target = i === rencanaKum.length - 1 && p >= 99.99 ? total : Math.round((total * p) / 100)
    const nilai = target - kum
    kum = target
    const r = tanggalMulai ? rentangMinggu(tanggalMulai, i + 1) : { mulai: '', selesai: '' }
    return { minggu: i + 1, mulai: r.mulai, selesai: r.selesai, bobot, nilai, kumulatif: kum, kumulatifPersen: p }
  })
}

import { romawi } from '../../lib/romawi'
export { romawi }

/** "3 BULAN (84 HARI KALENDER)" dari durasi kontrak. */
export function masaPelaksanaan(hari: number | null): string {
  if (!hari) return ''
  return `${Math.max(1, Math.round(hari / 30))} BULAN (${hari} HARI KALENDER)`
}

export interface PengaturanRpd { persen_perencanaan: number; persen_pengawasan: number; persen_pengelolaan: number }
export interface RpdMenu { menu_id: string; volume: number | null; satuan: string | null; mebelair: number }
export const RPD_BAWAAN: PengaturanRpd = { persen_perencanaan: 2.28, persen_pengawasan: 2.75, persen_pengelolaan: 3.1 }
export interface BarisRpdGuna {
  no: string; uraian: string; volume: number | null; satuan: string; hargaSatuan: number | null; jumlah: number; persen?: number
  /** Asal baris: bangunan atau item Management; kosong untuk biaya persen dan mebelair yang diketik per bangunan. */
  menuId?: string; itemId?: string; mebelairDari?: string
}
/** Item di bangunan Management, menjadi rincian biaya administrasi di RPD. */
export interface ItemManagement { id: string; uraian: string; volume: number; satuan: string; jumlah: number }

const persenTeks = (n: number) => `${n.toFixed(2).replace('.', ',')}%`

/**
 * RPD (Rencana Penggunaan Dana) format klien: A biaya fisik per bangunan (tanpa PPN), B biaya administrasi = isi bangunan
 * Management, C mebelair = bangunan Mebeler. RAB lama tanpa bangunan Management memakai % × sub total A untuk B, dan
 * mebelair yang dulu diketik per bangunan tetap ikut di C. Total dibulatkan ke bawah ke ribuan.
 */
export function susunRpd(o: {
  menu: { id: string; urutan: number; kategori: string; nama: string; jumlah: number; satuan: string }[]
  nilai: Map<string, number>
  pengaturan: PengaturanRpd | null
  rpdMenu: RpdMenu[]
  itemManagement?: ItemManagement[]
}) {
  const atur = o.pengaturan ?? RPD_BAWAAN
  const per = new Map(o.rpdMenu.map((r) => [r.menu_id, r]))
  const urut = [...o.menu].sort((a, b) => a.urutan - b.urutan)
  const vol = (m: (typeof urut)[number]) => {
    const r = per.get(m.id)
    return { volume: Number(r?.volume ?? m.jumlah) || null, satuan: r?.satuan || m.satuan }
  }
  const baris = (no: number, uraian: string, v: { volume: number | null; satuan: string }, jumlah: number, asal: Partial<BarisRpdGuna> = {}): BarisRpdGuna => ({
    ...asal, no: romawi(no), uraian, volume: v.volume, satuan: v.satuan, hargaSatuan: v.volume ? jumlah / v.volume : null, jumlah,
  })
  const a = urut.filter((m) => m.kategori !== 'perabot' && m.kategori !== 'management').map((m, i) => baris(i + 1, m.nama, vol(m), o.nilai.get(m.id) ?? 0, { menuId: m.id }))
  const subA = a.reduce((s, x) => s + x.jumlah, 0)
  const dariManagement = urut.some((m) => m.kategori === 'management')
  const b: BarisRpdGuna[] = dariManagement ? (o.itemManagement ?? []).map((x, i) => baris(i + 1, x.uraian, x, x.jumlah, { itemId: x.id })) : ([['BIAYA PERENCANAAN', atur.persen_perencanaan], ['BIAYA PENGAWASAN', atur.persen_pengawasan], ['BIAYA PENGELOLAAN', atur.persen_pengelolaan]] as const)
    .map(([u, p], i) => ({ no: romawi(i + 1), uraian: `${u} (${persenTeks(Number(p))})`, volume: null, satuan: '', hargaSatuan: null, jumlah: Math.round((subA * Number(p)) / 100), persen: Number(p) }))
  const subB = b.reduce((s, x) => s + x.jumlah, 0)
  const isiC = [
    ...urut.filter((m) => (per.get(m.id)?.mebelair ?? 0) > 0).map((m) => ({ uraian: `Mebelair - ${m.nama}`, v: vol(m), jumlah: Number(per.get(m.id)!.mebelair), asal: { mebelairDari: m.id } })),
    ...urut.filter((m) => m.kategori === 'perabot').map((m) => ({ uraian: m.nama, v: vol(m), jumlah: o.nilai.get(m.id) ?? 0, asal: { menuId: m.id } })),
  ]
  const c = isiC.map((x, i) => baris(i + 1, x.uraian, x.v, x.jumlah, x.asal))
  const subC = c.reduce((s, x) => s + x.jumlah, 0)
  const total = subA + subB + subC
  return { a, subA, b, subB, c, subC, total, dibulatkan: Math.floor(total / 1000) * 1000, pengaturan: atur, dariManagement }
}

export interface BabRks { judul: string; poin: string[]; /** uraian pekerjaan RAB yang tercakup (tanpa duplikat) */ lingkup?: string[] }
interface ProyekRks { nama_sekolah: string; alamat: string | null; kabupaten: string | null; tahun_anggaran: number; durasi_hari: number | null; nilai_bantuan: number }

const TEKNIS: { judul: string; kunci: RegExp; poin: string[] }[] = [
  { judul: 'Pekerjaan persiapan', kunci: /persiapan|pembersihan|papan nama|bongkar|direksi|bowplank|uitzet|mobilisasi/i, poin: [
    'Lokasi dibersihkan dari sisa bongkaran dan sampah sebelum pekerjaan dimulai; sisa bongkaran yang masih layak diserahkan kepada sekolah.',
    'Papan nama proyek dipasang di tempat yang mudah dilihat sejak awal pelaksanaan.',
    'Pengukuran dan pematokan dilakukan bersama pengawas dan dicatat dalam berita acara MC 0%.',
  ] },
  { judul: 'Pekerjaan pondasi', kunci: /galian|urugan|pondasi|tanah|batu kali|aanstamping/i, poin: [
    'Galian sesuai ukuran gambar; dasar galian rata dan bebas dari air serta lumpur sebelum diurug atau dipasang pondasi.',
    'Urugan dipadatkan lapis demi lapis setebal paling banyak 20 cm.',
    'Pasangan pondasi batu kali memakai adukan sesuai analisa, siar penuh terisi adukan.',
  ] },
  { judul: 'Pekerjaan beton', kunci: /beton|sloof|kolom|balok|ring|plat|bekisting|pembesian|besi/i, poin: [
    'Mutu beton dan diameter tulangan sesuai gambar dan analisa; semen, pasir, dan kerikil bersih dan memenuhi standar.',
    'Bekisting kokoh, rapat, dan tidak bocor; pengecoran dilakukan sekaligus dan dipadatkan.',
    'Beton dirawat basah sekurang-kurangnya 7 hari setelah pengecoran.',
  ] },
  { judul: 'Pekerjaan dinding', kunci: /pasangan|bata|batako|hebel|plester|acian|trasram/i, poin: [
    'Bata direndam sebelum dipasang; pasangan tegak lurus, siar rata, dan tidak lebih dari 1 m tinggi per hari.',
    'Plesteran rata dan tegak dengan tebal sesuai analisa; acian halus tanpa retak rambut.',
  ] },
  { judul: 'Pekerjaan kusen, pintu & jendela', kunci: /kusen|pintu|jendela|engsel|kunci|kaca|handle|grendel/i, poin: [
    'Kayu kusen kering, lurus, dan bebas cacat; ukuran profil sesuai gambar.',
    'Daun pintu dan jendela terpasang rata dan dapat dibuka-tutup tanpa macet; perlengkapan (engsel, kunci, grendel) terpasang lengkap.',
  ] },
  { judul: 'Pekerjaan atap', kunci: /atap|genteng|genting|rangka baja|baja ringan|reng|usuk|nok|lisplang|talang/i, poin: [
    'Rangka atap terpasang sesuai gambar dan spesifikasi pabrik, sekrup lengkap dan kencang.',
    'Penutup atap terpasang rapat, lurus, dan tidak bocor; bubungan dan sambungan diberi penutup yang sesuai.',
  ] },
  { judul: 'Pekerjaan plafon', kunci: /plafon|plafond|gypsum|grc|list profil|hollow/i, poin: [
    'Rangka plafon rata, sejajar, dan kuat; jarak rangka sesuai spesifikasi bahan.',
    'Sambungan papan plafon dikompon rata sebelum dicat; list profil terpasang lurus.',
  ] },
  { judul: 'Pekerjaan lantai', kunci: /lantai|keramik|granit|tegel|rabat|plint/i, poin: [
    'Lapisan dasar lantai rata dan padat; keramik dipasang dengan adukan penuh, nat lurus dan rata.',
    'Keramik yang retak, gompal, atau berbunyi kopong dibongkar dan dipasang ulang.',
  ] },
  { judul: 'Pekerjaan pengecatan', kunci: /cat|pengecatan|plamir|meni|pelitur|politur/i, poin: [
    'Bidang yang dicat bersih, kering, dan diplamir; pengecatan sekurang-kurangnya dua lapis sampai warna merata.',
    'Merek dan warna cat disetujui sekolah sebelum dipakai.',
  ] },
  { judul: 'Pekerjaan sanitasi dan air bersih', kunci: /closet|kloset|wastafel|kran|pipa|septic|sanitair|floor drain|urinoir|toilet/i, poin: [
    'Pipa air bersih dan air kotor terpasang dengan kemiringan cukup, sambungan rapat, dan diuji tidak bocor.',
    'Perlengkapan sanitasi terpasang kokoh dan berfungsi baik saat serah terima.',
  ] },
  { judul: 'Pekerjaan listrik', kunci: /listrik|kabel|saklar|stop kontak|lampu|mcb|panel|instalasi/i, poin: [
    'Instalasi listrik memakai kabel berstandar SNI, dalam pipa pelindung, dengan sambungan di dalam kotak sambung.',
    'Seluruh titik lampu dan stop kontak diuji menyala dan aman sebelum serah terima.',
  ] },
  { judul: 'Pekerjaan mebeler', kunci: /meja|kursi|lemari|papan tulis|perabot|mebel|rak/i, poin: [
    'Mebeler baru, sesuai spesifikasi dan jumlah dalam RAB, diperiksa bersama sebelum diterima.',
    'Mebeler yang cacat atau tidak sesuai dikembalikan kepada penyedia untuk diganti.',
  ] },
]

/** RKS dari data proyek dan uraian pekerjaan RAB: syarat umum, administrasi, teknis per jenis pekerjaan, K3. */
const UMUM_TEKNIS = 'Pekerjaan dilaksanakan sesuai gambar, RAB, dan petunjuk tertulis pengawas; bahan yang dipakai baru, sesuai spesifikasi, dan diperiksa pengawas sebelum dipasang.'
const POIN_TAMBAHAN: Record<string, string[]> = {
  'Pekerjaan bongkaran': ['Bongkaran dilakukan hati-hati agar bagian bangunan yang dipertahankan tidak rusak; puing dibuang ke tempat yang disetujui sekolah.', 'Bahan bongkaran yang masih layak didata dan diserahkan kepada sekolah.'],
  'Pekerjaan tanah': ['Galian sesuai ukuran gambar; dasar galian rata dan bebas dari air serta lumpur.', 'Urugan dipadatkan lapis demi lapis setebal paling banyak 20 cm.'],
}
const normUraian = (u: string) => u.toLowerCase().replace(/\s+/g, ' ').trim()

export function susunRks(p: ProyekRks, itemRab: (string | { uraian: string; kelompok?: string | null })[]): BabRks[] {
  const item = itemRab.map((x) => (typeof x === 'string' ? { uraian: x, kelompok: '' } : x))
  const hari = p.durasi_hari ?? 120
  const umum: BabRks = { judul: 'Syarat umum', poin: [
    `Pekerjaan ini adalah Program Revitalisasi Satuan Pendidikan Tahun ${p.tahun_anggaran} pada ${p.nama_sekolah}${p.alamat ? `, ${p.alamat}` : ''}${p.kabupaten ? `, ${p.kabupaten}` : ''}.`,
    'Pekerjaan dilaksanakan secara swakelola oleh Panitia Pembangunan Satuan Pendidikan (P2SP) dengan sumber dana APBN.',
    `Waktu pelaksanaan ${hari} (${terbilangAngka(hari).toLowerCase()}) hari kalender sejak tanggal mulai pekerjaan.`,
    'Lingkup pekerjaan meliputi seluruh item dalam Rencana Anggaran Biaya (RAB) yang telah disahkan beserta perubahannya melalui CCO/adendum.',
    'Bila terdapat perbedaan antara gambar, RAB, dan RKS, yang berlaku adalah keputusan tertulis pengawas bersama Ketua P2SP.',
  ] }
  const admin: BabRks = { judul: 'Syarat administrasi dan pelaporan', poin: [
    'Pengawas membuat laporan harian, mingguan, dan bulanan, laporan pendahuluan (0%), laporan kemajuan 50%, serta laporan akhir 100%.',
    'Setiap tahap pekerjaan didokumentasikan dengan foto bertanggal dan berlokasi dari arah yang sama (kondisi 0%, ≥50%, dan 100%).',
    'Pengadaan barang/jasa mengikuti rantai PBJ: perencanaan, pembandingan, negosiasi, surat pemesanan, pemeriksaan, berita acara serah terima, dan bukti pembayaran.',
    'Setiap pengeluaran dicatat dalam Buku Kas Umum beserta bukti yang sah (nota, kwitansi, atau SPK sesuai nilainya) dan pajak yang wajib dipungut.',
  ] }
  // Satu bab teknis per kelompok pekerjaan RAB (urut jenis baku), lingkupnya = uraian RAB tanpa duplikat antar ruang.
  const per = new Map<string, string[]>()
  for (const i of item) {
    const k = kelompokItem(i)
    const xs = per.get(k) ?? []
    if (!xs.some((u) => normUraian(u) === normUraian(i.uraian))) xs.push(i.uraian.trim())
    per.set(k, xs)
  }
  const urut = (k: string) => { const i = JENIS_PEKERJAAN.findIndex(([n]) => n === k); return i < 0 ? (k === KELOMPOK_LAIN ? 999 : 500) : i }
  const teknis: BabRks[] = [...per].sort((a, b) => urut(a[0]) - urut(b[0])).map(([judul, lingkup]) => ({
    judul, lingkup, poin: TEKNIS.find((t) => t.judul === judul)?.poin ?? POIN_TAMBAHAN[judul] ?? [UMUM_TEKNIS],
  }))
  const k3: BabRks = { judul: 'Keselamatan dan kesehatan kerja', poin: [
    'Pekerja memakai alat pelindung diri (helm, sepatu, sarung tangan, rompi) selama bekerja.',
    'Area kerja diberi pembatas dan rambu agar aman bagi siswa dan warga sekolah; kotak P3K tersedia di lokasi.',
    'Bahan dan alat disimpan rapi dan aman; sisa bahan dan sampah dibersihkan setiap hari.',
  ] }
  return [umum, admin, ...teknis, k3]
}
