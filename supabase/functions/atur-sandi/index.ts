// Edge Function (Deno): Team Leader memberi kata sandi sementara baru untuk anggota kantornya yang lupa kata sandi.
// Deploy: npx supabase functions deploy atur-sandi
import { createClient } from 'npm:@supabase/supabase-js@2'
import { bolehAturSandi, validasiAturSandi } from './validasi.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const balas = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return balas(405, { pesan: 'Metode tidak didukung' })

  const url = Deno.env.get('SUPABASE_URL')!
  const pemanggil = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
  const { data: userData } = await pemanggil.auth.getUser()
  if (!userData.user) return balas(401, { pesan: 'Harus masuk' })

  const v = validasiAturSandi(await req.json().catch(() => null))
  if (!v.ok) return balas(400, { pesan: v.pesan })

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const orang = async (id: string) => (await admin.from('pengguna').select('kantor_id, team_leader, aktif').eq('id', id).maybeSingle()).data
  const tolak = bolehAturSandi(await orang(userData.user.id), await orang(v.data.penggunaId))
  if (tolak) return balas(403, { pesan: tolak })

  const { error } = await admin.auth.admin.updateUserById(v.data.penggunaId, { password: v.data.sandi })
  if (error) return balas(500, { pesan: 'Gagal mengatur kata sandi' })
  return balas(200, { ok: true })
})
