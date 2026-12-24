-- Peran utama anggota: diberikan Team Leader tanpa menunggu ada proyek. Hanya patokan; hak di tiap proyek tetap dari penugasan.
-- Satu pengecualian: anggota dengan peran utama perencana boleh membuat proyek pertamanya.
-- Hanya menambah kolom; yang belum diisi (null) memakai peran dari penugasannya seperti semula.
alter table public.pengguna add column jabatan_utama text check (jabatan_utama in ('perencana', 'pengawas', 'admin'));
comment on column public.pengguna.jabatan_utama is 'Peran utama yang diberikan Team Leader; null = belum diisi. Hak per proyek tetap dari penugasan.';
-- Siapa yang boleh mengubah sudah dibatasi policy pengguna_ubah_tl (Team Leader kantor yang sama)
grant update (jabatan_utama) on public.pengguna to authenticated;

create or replace function app.boleh_buat_proyek() returns boolean
language sql stable security definer set search_path = public as $$
  select app.is_team_leader() or exists (
    select 1 from public.pengguna u where u.id = auth.uid() and u.aktif and u.jabatan_utama = 'perencana'
  ) or exists (
    select 1 from public.penugasan t join public.proyek pr on pr.id = t.proyek_id join public.pengguna u on u.id = t.pengguna_id
    where t.pengguna_id = auth.uid() and t.jabatan = 'perencana' and u.aktif and pr.kantor_id = app.kantor_saya()
  )
$$;
