// Simulasi alur perencana dari proyek kosong sampai kurva S disahkan, dengan "server" di memori (sim-server.ts).
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import { ToastProvider } from '../../src/layout/Toast'
import { HalamanRab } from '../../src/modules/ahsp-rab/HalamanRab'
import { HalamanJadwal } from '../../src/modules/pengawasan/HalamanJadwal'
import { S, simBaru } from './sim-server'

vi.mock('../../src/modules/ahsp-rab/api-rab', async () => (await import('./sim-server')).apiRab)
vi.mock('../../src/modules/ahsp-rab/api-pustaka', async () => (await import('./sim-server')).apiPustaka)
vi.mock('../../src/modules/pengawasan/api-pengawasan', async (asli) => ({ ...(await asli<object>()), ...(await import('./sim-server')).apiPengawasan }))
vi.mock('../../src/modules/pengawasan/api-jadwal', async () => (await import('./sim-server')).apiJadwal)
vi.mock('../../src/modules/proyek/api', async () => (await import('./sim-server')).apiProyek)
vi.mock('../../src/modules/cco/api-cco', async () => ({ useCco: (await import('./sim-server')).apiLain.useCco }))
vi.mock('../../src/modules/cco/api-backup', async (asli) => ({ ...(await asli<object>()), useBackup: (await import('./sim-server')).apiLain.useBackup }))
vi.mock('../../src/modules/tim/useJabatan', async () => ({ useJabatan: (await import('./sim-server')).apiLain.useJabatan }))
vi.mock('../../src/modules/tim/api', async () => ({ useAnggotaKantor: (await import('./sim-server')).apiLain.useAnggotaKantor }))
vi.mock('../../src/auth/useSesi', async () => ({ useSesi: (await import('./sim-server')).apiLain.useSesi }))

const buka = (url: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[url]}>
      <ToastProvider>
        <Routes>
          <Route path="/proyek/:id/rab" element={<HalamanRab />} />
          <Route path="/proyek/:id/jadwal" element={<HalamanJadwal />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
  </QueryClientProvider>,
)

beforeEach(() => { S.sim = simBaru({ peran: ['perencana'] }); localStorage.clear() })

test('perencana: RAB kosong → menu di tabel → item AHSP → judul + analisa baru → volume di sel → rekap → pengawas mengunci', async () => {
  const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValue(true)
  buka('/proyek/p1/rab')
  // 1. Proyek kosong: tabel RAB langsung tampil; menu pertama diisi di baris terakhir tabel
  expect(await screen.findByRole('table', { name: 'Tabel RAB' })).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Nama menu baru'), 'Ruang Kelas 1')
  await userEvent.click(screen.getByRole('button', { name: 'Tambah menu' }))
  // 2. Tambah item dari AHSP resmi: kode analisa di kolom sendiri
  await userEvent.type(await screen.findByRole('combobox', { name: 'Kode analisa item baru di Ruang Kelas 1' }), 'plafon')
  await userEvent.click(screen.getByRole('option', { name: /\[A\.4\.4\] - Pasang plafon gypsum/ }))
  await userEvent.type(screen.getByLabelText('Volume item baru di Ruang Kelas 1'), '20{Enter}')
  expect(await screen.findByRole('button', { name: 'Ubah volume Pasang plafon gypsum' })).toHaveTextContent('20')
  expect(S.sim.item[0]).toMatchObject({ ahsp_id: 'aPlafon', volume: '20' })
  // 3. Judul baru lewat tombol +, lalu item tanpa analisa di pustaka → buat analisa baru di tempat
  await userEvent.click(screen.getByRole('button', { name: 'Tambah judul di Ruang Kelas 1' }))
  await userEvent.type(screen.getByLabelText('Nama judul baru di Ruang Kelas 1'), 'Pekerjaan lisplang{Enter}')
  await userEvent.type(screen.getByRole('combobox', { name: 'Kode analisa item baru di Pekerjaan lisplang' }), 'Lisplang GRC')
  await userEvent.click(screen.getByRole('option', { name: 'Buat analisa baru "Lisplang GRC"' }))
  const d = screen.getByRole('dialog', { name: 'Analisa baru' })
  await userEvent.selectOptions(within(d).getByLabelText('Satuan analisa'), 'm1')
  await userEvent.type(within(d).getByLabelText('Cari tenaga kerja'), 'tukang')
  await userEvent.click(within(d).getByRole('button', { name: /L\.02 · Tukang kayu/ }))
  await userEvent.type(within(d).getByLabelText('Koefisien Tukang kayu'), '0,2')
  await userEvent.click(within(d).getByRole('button', { name: 'Simpan & pakai di RAB' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await userEvent.click(screen.getByRole('button', { name: 'Tambah item ke Pekerjaan lisplang' }))
  expect(await screen.findByRole('button', { name: 'Ubah volume Lisplang GRC' })).toBeInTheDocument()
  expect(S.sim.item.find((i) => i.uraian === 'Lisplang GRC')).toMatchObject({ kelompok: 'Pekerjaan lisplang' })
  expect(S.sim.ahsp.find((a) => a.kode === 'ATP-0001')?.pustaka_id).toBe('pCustom')
  // 4. Volume di sel: Esc membatalkan, Enter menyimpan
  await userEvent.click(screen.getByRole('button', { name: 'Ubah volume Lisplang GRC' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Ubah volume Lisplang GRC' }), '99{Escape}')
  expect(S.sim.item.find((i) => i.uraian === 'Lisplang GRC')!.volume).toBe('0')
  await userEvent.click(screen.getByRole('button', { name: 'Ubah volume Lisplang GRC' }))
  const sel = screen.getByRole('textbox', { name: 'Ubah volume Lisplang GRC' })
  await userEvent.clear(sel)
  await userEvent.type(sel, '36{Enter}')
  await waitFor(() => expect(S.sim.item.find((i) => i.uraian === 'Lisplang GRC')!.volume).toBe('36'))
  // 5. Rekap: 20 m2 × (10.000 + 29.000 + 33.250) + 36 m1 × 29.000 = 1.445.000 + 1.044.000
  await userEvent.click(screen.getByRole('tab', { name: 'Rekap + PPN' }))
  const rekap = await screen.findByRole('table', { name: 'Rekapitulasi RAB' })
  expect(within(rekap).getByRole('row', { name: 'Dibulatkan' })).toHaveTextContent('2.489.000')
  await userEvent.click(screen.getByRole('tab', { name: 'RAB' }))
  // 6. Perencana tidak mengesahkan; pengawas mengecek lalu mengunci → terkunci, angka tidak bisa diklik
  expect(screen.queryByRole('button', { name: /Sahkan RAB|kunci RAB/ })).toBeNull()
  cleanup()
  S.sim.peran = ['pengawas']
  buka('/proyek/p1/rab')
  await userEvent.click(await screen.findByRole('button', { name: 'RAB sudah dicek, kunci RAB' }))
  expect(await screen.findByText('RAB terkunci karena sudah dicek pengawas')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Ubah volume/ })).toBeNull()
  expect(S.sim.proyek.status_rab).toBe('disahkan')
  konfirmasi.mockRestore()
})

test('perencana: kurva S usulan otomatis → klik minggu → sahkan; setelah sah hanya baca', async () => {
  S.sim = simBaru({
    peran: ['perencana'],
    menu: [{ id: 'm1', proyek_id: 'p1', urutan: 1, kategori: 'rehabilitasi', nama: 'Ruang Kelas 1', jumlah: 1, satuan: 'Ruang' }],
    item: [
      { id: 'i1', proyek_id: 'p1', menu_id: 'm1', urutan: 1, ahsp_id: null, uraian: 'Bongkar plafon', satuan: 'm2', volume: '20', harga_manual: 25_000, kelompok: '' },
      { id: 'i2', proyek_id: 'p1', menu_id: 'm1', urutan: 2, ahsp_id: 'aPlafon', uraian: 'Pasang plafon gypsum', satuan: 'm2', volume: '20', harga_manual: null, kelompok: '' },
    ],
  })
  S.sim.proyek.status_rab = 'disahkan'
  const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValue(true)
  buka('/proyek/p1/jadwal')
  expect(await screen.findByText(/Usulan otomatis/)).toBeInTheDocument()
  await waitFor(() => expect(S.sim.jadwal).toHaveLength(2), { timeout: 3000 })
  const bongkar = S.sim.jadwal.find((j) => j.rab_item_id === 'i1')!
  const pasang = S.sim.jadwal.find((j) => j.rab_item_id === 'i2')!
  expect(Math.min(...bongkar.minggu!)).toBeLessThanOrEqual(Math.min(...pasang.minggu!))
  await userEvent.click(screen.getByRole('button', { name: 'Pasang plafon gypsum minggu 12' }))
  await waitFor(() => expect(S.sim.jadwal.find((j) => j.rab_item_id === 'i2')!.minggu).toContain(12), { timeout: 3000 })
  await userEvent.click(screen.getByRole('button', { name: 'Sahkan kurva S' }))
  expect(await screen.findByText('Kurva S rencana terkunci karena sudah disahkan')).toBeInTheDocument()
  expect(S.sim.proyek.status_jadwal).toBe('disahkan')
  expect(screen.queryByRole('button', { name: /minggu \d+$/ })).toBeNull()
  konfirmasi.mockRestore()
})
