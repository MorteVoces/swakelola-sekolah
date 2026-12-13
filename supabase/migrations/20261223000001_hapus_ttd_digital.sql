-- Tanda tangan pejabat basah di dokumen cetak; gambar tanda tangan tidak lagi diunggah.
-- Berkas ttd-* lama di bucket 'berkas' dibuang lewat API storage (hapus langsung di storage.objects tidak diizinkan).
alter table public.pejabat_proyek drop column ttd_path;
