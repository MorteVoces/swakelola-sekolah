# Revitalisasi Sekolah

Pengelolaan perencanaan, pengawasan, dan administrasi sekolah penerima Program Revitalisasi Satuan Pendidikan.

## Susunan RAB

**RAB**:
Daftar pekerjaan satu proyek sekolah beserta volume dan harganya, yang menjadi dasar **Nilai kontrak**.

**Ruang**:
Tingkat teratas dalam **RAB**, yaitu satu ruang atau bangunan yang dikerjakan, misalnya Rehabilitasi Ruang Kelas 1.
_Avoid_: Menu

**Judul**:
Kelompok pekerjaan di dalam satu **Ruang**, misalnya Pekerjaan atap. Bisa dibagi lagi menjadi **Sub judul**.

**Sub judul**:
Pembagian lebih rinci di dalam satu **Judul**.

**Item**:
Satu baris pekerjaan dalam **RAB** yang punya satuan, volume, dan harga satuan.

**Nilai kontrak**:
Total **RAB** termasuk PPN setelah dibulatkan. Tidak pernah diketik terpisah dari **RAB**.
_Avoid_: Nilai bantuan

## Status RAB

**Draf**:
**RAB** yang masih disusun perencana.

**Menunggu dicek**:
**RAB** yang sudah dikirim perencana untuk diperiksa pengawas dan sedang tidak diubah.

**Terkunci**:
**RAB** yang sudah diperiksa, sehingga isi dan harganya tetap.
_Avoid_: Disahkan

**Pekerjaan lapangan mulai**:
Saat proyek pertama kali punya laporan harian, MC 0%, atau CCO.

## Harga

**Harga dasar**:
Harga satu bahan, upah, atau alat di satu daerah pada satu tahun anggaran.
_Avoid_: HSPK

**Analisa**:
Rincian tenaga, bahan, dan alat beserta koefisiennya untuk mengerjakan satu satuan pekerjaan.
_Avoid_: AHSP (kecuali saat menyebut dokumen resminya)

**Harga satuan**:
Harga jadi untuk satu satuan pekerjaan, hasil hitungan **Analisa** dengan **Harga dasar**, termasuk overhead dan keuntungan. Tidak pernah diketik langsung pada **Item**.

**Kategori material**:
Kelompok material sejenis di daftar **Harga dasar**, misalnya Semen dan agregat. Ditebak dari nama material dan bisa dipindah.

**Perlu dirapikan**:
Material yang belum punya kategori, belum punya harga, atau namanya sama dengan material lain bersatuan sama.

## Nama yang dipakai di layar

**Data sekolah**:
Halaman identitas sekolah, kontrak, pejabat, dan tim satu proyek.
_Avoid_: Info proyek

**CCO / adendum**:
Perubahan volume atau pekerjaan setelah **RAB** terkunci. Disebut CCO bila nilai kontrak tetap, dan adendum bila nilainya berubah.
_Avoid_: Addendum

**Menu bawah**:
Deretan tombol pindah halaman di bagian bawah layar proyek.
_Avoid_: Dock
