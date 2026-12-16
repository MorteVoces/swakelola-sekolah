-- Logistik: nomor urut BPB (Buku Penerimaan Barang) per mutasi, format BUKU MATERIAL klien.
alter table public.material_mutasi add column nomor_bpb text not null default '' check (length(nomor_bpb) <= 40);
