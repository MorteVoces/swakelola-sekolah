import { antrePelan } from './antre-pelan'

test('paling banyak dua bersamaan, semua selesai, dan galat tidak menyumbat antrean', async () => {
  const antre = antrePelan(2)
  let kini = 0, puncak = 0
  const kerja = (i: number) => antre(async () => {
    puncak = Math.max(puncak, ++kini)
    await new Promise((r) => setTimeout(r, 1))
    kini--
    if (i === 1) throw new Error('gagal')
    return i
  })
  const h = await Promise.allSettled([0, 1, 2, 3, 4].map(kerja))
  expect(puncak).toBe(2)
  expect(h.map((x) => (x.status === 'fulfilled' ? x.value : x.reason.message))).toEqual([0, 'gagal', 2, 3, 4])
})
