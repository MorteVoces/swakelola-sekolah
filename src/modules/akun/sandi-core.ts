export interface IsiSandi { lama: string; baru: string; ulang: string }
/** Galat per field; kosong = boleh dikirim. */
export function cekSandi(i: IsiSandi): Partial<IsiSandi> {
  const g: Partial<IsiSandi> = {}
  if (!i.lama) g.lama = 'Isi kata sandi yang sekarang'
  if (i.baru.length < 8) g.baru = 'Minimal 8 karakter'
  else if (i.baru === i.lama) g.baru = 'Harus berbeda dengan kata sandi sekarang'
  if (i.ulang !== i.baru) g.ulang = 'Belum sama dengan kata sandi baru'
  return g
}
