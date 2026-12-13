// Logika murni dokumen perencanaan: RPD (rencana penarikan dana) dan RKS (rencana kerja dan syarat).
import { terbilangAngka } from '../../lib/terbilang'
import { rentangMinggu } from '../pengawasan/progres-core'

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

export interface BabRks { judul: string; poin: string[] }
interface ProyekRks { nama_sekolah: string; alamat: string | null; kabupaten: string | null; tahun_anggaran: number; durasi_hari: number | null; nilai_bantuan: number }

const TEKNIS: { judul: string; kunci: RegExp; poin: string[] }[] = [
  { judul: 'Pekerjaan persiapan', kunci: /persiapan|pembersihan|papan nama|bongkar|direksi|bowplank|uitzet|mobilisasi/i, poin: [
    'Lokasi dibersihkan dari sisa bongkaran dan sampah sebelum pekerjaan dimulai; sisa bongkaran yang masih layak diserahkan kepada sekolah.',
    'Papan nama proyek dipasang di tempat yang mudah dilihat sejak awal pelaksanaan.',
    'Pengukuran dan pematokan dilakukan bersama pengawas dan dicatat dalam berita acara MC 0%.',
  ] },
  { judul: 'Pekerjaan tanah dan pondasi', kunci: /galian|urugan|pondasi|tanah|batu kali|aanstamping/i, poin: [
    'Galian sesuai ukuran gambar; dasar galian rata dan bebas dari air serta lumpur sebelum diurug atau dipasang pondasi.',
    'Urugan dipadatkan lapis demi lapis setebal paling banyak 20 cm.',
    'Pasangan pondasi batu kali memakai adukan sesuai analisa, siar penuh terisi adukan.',
  ] },
  { judul: 'Pekerjaan beton', kunci: /beton|sloof|kolom|balok|ring|plat|bekisting|pembesian|besi/i, poin: [
    'Mutu beton dan diameter tulangan sesuai gambar dan analisa; semen, pasir, dan kerikil bersih dan memenuhi standar.',
    'Bekisting kokoh, rapat, dan tidak bocor; pengecoran dilakukan sekaligus dan dipadatkan.',
    'Beton dirawat basah sekurang-kurangnya 7 hari setelah pengecoran.',
  ] },
  { judul: 'Pekerjaan pasangan dan plesteran', kunci: /pasangan|bata|batako|hebel|plester|acian|trasram/i, poin: [
    'Bata direndam sebelum dipasang; pasangan tegak lurus, siar rata, dan tidak lebih dari 1 m tinggi per hari.',
    'Plesteran rata dan tegak dengan tebal sesuai analisa; acian halus tanpa retak rambut.',
  ] },
  { judul: 'Pekerjaan kusen, pintu, dan jendela', kunci: /kusen|pintu|jendela|engsel|kunci|kaca|handle|grendel/i, poin: [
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
  { judul: 'Pekerjaan perabot', kunci: /meja|kursi|lemari|papan tulis|perabot|mebel|rak/i, poin: [
    'Perabot baru, sesuai spesifikasi dan jumlah dalam RAB, diperiksa bersama sebelum diterima.',
    'Perabot yang cacat atau tidak sesuai dikembalikan kepada penyedia untuk diganti.',
  ] },
]

/** RKS dari data proyek dan uraian pekerjaan RAB: syarat umum, administrasi, teknis per jenis pekerjaan, K3. */
export function susunRks(p: ProyekRks, uraian: string[]): BabRks[] {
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
  const teks = uraian.join(' \n ')
  const teknis = TEKNIS.filter((t) => t.kunci.test(teks)).map((t) => ({ judul: t.judul, poin: t.poin }))
  const k3: BabRks = { judul: 'Keselamatan dan kesehatan kerja', poin: [
    'Pekerja memakai alat pelindung diri (helm, sepatu, sarung tangan, rompi) selama bekerja.',
    'Area kerja diberi pembatas dan rambu agar aman bagi siswa dan warga sekolah; kotak P3K tersedia di lokasi.',
    'Bahan dan alat disimpan rapi dan aman; sisa bahan dan sampah dibersihkan setiap hari.',
  ] }
  return [umum, admin, ...teknis, k3]
}
