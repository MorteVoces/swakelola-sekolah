import { renderHook } from '@testing-library/react'
import { afterEach, test, expect } from 'vitest'
import { useLayarHp, useLayarLaci } from './useLayarHp'

const asli = window.matchMedia
afterEach(() => { window.matchMedia = asli })
const lebar = (px: number) => {
  window.matchMedia = ((q: string) => {
    const m = /max-width:\s*(\d+)px/.exec(q)
    return { matches: m ? px <= Number(m[1]) : false, media: q, addEventListener: () => {}, removeEventListener: () => {} }
  }) as unknown as typeof window.matchMedia
}

test('HP (formulir bertab) sampai 767 px', () => {
  lebar(767); expect(renderHook(() => useLayarHp()).result.current).toBe(true)
  lebar(768); expect(renderHook(() => useLayarHp()).result.current).toBe(false)
})

test('sidebar jadi laci sampai 1023 px (tablet memakai lebar penuh, tidak terhimpit sidebar)', () => {
  lebar(820); expect(renderHook(() => useLayarLaci()).result.current).toBe(true)
  lebar(1023); expect(renderHook(() => useLayarLaci()).result.current).toBe(true)
  lebar(1024); expect(renderHook(() => useLayarLaci()).result.current).toBe(false)
})
