/** Bawa fokus ke isian pertama yang bertanda salah. Panggil setelah tanda galatnya tampil (flushSync). */
export function fokusGalat(wadah: ParentNode | null): void {
  wadah?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}
