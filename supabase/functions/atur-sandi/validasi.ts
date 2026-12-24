export type HasilValidasi = { ok: true; data: { penggunaId: string; sandi: string } } | { ok: false; pesan: string }

export function validasiAturSandi(body: unknown): HasilValidasi {
  if (!body || typeof body !== 'object') return { ok: false, pesan: 'Data tidak valid' }
  const b = body as Record<string, unknown>
  const penggunaId = typeof b.penggunaId === 'string' ? b.penggunaId : ''
  const sandi = typeof b.sandi === 'string' ? b.sandi : ''
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(penggunaId)) return { ok: false, pesan: 'Anggota tidak dikenal' }
  if (sandi.length < 8) return { ok: false, pesan: 'Kata sandi minimal 8 karakter' }
  return { ok: true, data: { penggunaId, sandi } }
}

interface Orang { kantor_id: string; team_leader: boolean; aktif: boolean }
/** Hanya Team Leader aktif, untuk anggota kantornya sendiri; sesama Team Leader mengganti sandinya masing-masing. */
export function bolehAturSandi(pemanggil: Orang | null, target: Orang | null): string | null {
  if (!pemanggil?.team_leader || !pemanggil.aktif) return 'Hanya Team Leader yang bisa mengatur kata sandi anggota'
  if (!target || target.kantor_id !== pemanggil.kantor_id) return 'Anggota tidak dikenal'
  if (target.team_leader) return 'Kata sandi Team Leader hanya bisa diganti oleh orangnya sendiri'
  return null
}
