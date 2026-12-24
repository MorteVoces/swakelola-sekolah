-- Tim bawaan: pengawas dan admin yang ditentukan Team Leader, otomatis ditugaskan di setiap proyek baru.
-- Hanya menambah; proyek yang sudah ada tidak berubah. Perencana tetap pembuat proyeknya (simpan_proyek).
create table public.tim_bawaan (
  kantor_id uuid not null references public.kantor (id) on delete cascade,
  jabatan text not null check (jabatan in ('pengawas', 'admin')),
  pengguna_id uuid not null references public.pengguna (id) on delete cascade,
  primary key (kantor_id, jabatan)
);
create index tim_bawaan_pengguna_idx on public.tim_bawaan (pengguna_id);
comment on table public.tim_bawaan is 'Pengawas dan admin yang otomatis ditugaskan di proyek baru. Diatur Team Leader.';

alter table public.tim_bawaan enable row level security;
revoke all on public.tim_bawaan from anon, authenticated;
grant select, insert, update, delete on public.tim_bawaan to authenticated;
create policy tim_bawaan_lihat on public.tim_bawaan for select to authenticated using (kantor_id = (select app.kantor_saya()));
create policy tim_bawaan_tambah on public.tim_bawaan for insert to authenticated
  with check ((select app.is_team_leader()) and kantor_id = (select app.kantor_saya())
    and exists (select 1 from public.pengguna u where u.id = pengguna_id and u.kantor_id = tim_bawaan.kantor_id));
create policy tim_bawaan_ubah on public.tim_bawaan for update to authenticated
  using ((select app.is_team_leader()) and kantor_id = (select app.kantor_saya()))
  with check (kantor_id = (select app.kantor_saya())
    and exists (select 1 from public.pengguna u where u.id = pengguna_id and u.kantor_id = tim_bawaan.kantor_id));
create policy tim_bawaan_hapus on public.tim_bawaan for delete to authenticated
  using ((select app.is_team_leader()) and kantor_id = (select app.kantor_saya()));

/* Yang nonaktif atau sudah jadi Team Leader dilewati, jadi jabatannya kosong seperti sebelum ada tim bawaan. */
create function app.isi_tim_bawaan() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into penugasan (proyek_id, pengguna_id, jabatan, dibuat_oleh)
  select new.id, b.pengguna_id, b.jabatan, auth.uid()
  from tim_bawaan b join pengguna u on u.id = b.pengguna_id
  where b.kantor_id = new.kantor_id and u.kantor_id = new.kantor_id and u.aktif and not u.team_leader
  on conflict do nothing;
  return new;
end $$;
revoke all on function app.isi_tim_bawaan() from public, anon, authenticated;
create trigger isi_tim_bawaan after insert on public.proyek for each row execute function app.isi_tim_bawaan();
