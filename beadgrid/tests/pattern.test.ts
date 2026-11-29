import { describe, expect, it } from 'vitest'
import { getPalette } from '../src/data/palettes'
import { SAMPLES, getSamplePattern } from '../src/data/samples'
import { adjustColor, hexToRgb, rgbToLab, rgbToHex } from '../src/lib/color'
import {
  countBeads,
  countBoards,
  createColorMap,
  createMatcher,
  floodFill,
  getColorUsage,
  limitColors,
  lineIndices,
  physicalSizeCm,
} from '../src/lib/pattern'
import type { Pattern } from '../src/types'

describe('palettes', () => {
  it('has valid, unique color codes and hex values', () => {
    for (const palette of ['hama', 'perler', 'mard'].map(getPalette)) {
      expect(palette.colors.length).toBeGreaterThan(50)
      const codes = new Set(palette.colors.map((color) => color.code))
      expect(codes.size).toBe(palette.colors.length)
      for (const color of palette.colors) {
        expect(color.hex).toMatch(/^#[0-9A-F]{6}$/)
      }
    }
  })

  it('excludes special-finish Hama colors', () => {
    const hama = getPalette('hama')
    expect(hama.colors.some((color) => /pearl|gold|silver|translucent/i.test(color.name))).toBe(false)
  })
})

describe('sample patterns', () => {
  it('all sample rows are rectangular', () => {
    for (const sample of SAMPLES) {
      const widths = new Set(sample.rows.map((row) => row.length))
      expect(widths.size).toBe(1)
      expect(sample.rows).toHaveLength(16)
    }
  })

  it('builds a non-empty pattern in the chosen palette', () => {
    const palette = getPalette('hama')
    const colors = createColorMap(palette)
    for (const sample of SAMPLES) {
      const pattern = getSamplePattern(sample.id, 'hama')
      expect(pattern.width).toBe(16)
      expect(pattern.height).toBe(16)
      expect(countBeads(pattern)).toBeGreaterThan(60)
      expect(getColorUsage(pattern, palette).length).toBeGreaterThanOrEqual(2)
      for (const code of pattern.cells) {
        if (code) expect(colors.has(code)).toBe(true)
      }
    }
  })
})

describe('pattern utilities', () => {
  const palette = getPalette('hama')
  const matcher = createMatcher(palette)

  it('limits the number of used colors while keeping beads', () => {
    const pattern = getSamplePattern('cat', 'hama')
    const limited = limitColors(pattern.cells, palette, 3, matcher)
    expect(new Set(limited.filter(Boolean)).size).toBeLessThanOrEqual(3)
    expect(limited.filter(Boolean)).toHaveLength(pattern.cells.filter(Boolean).length)
  })

  it('flood fills connected cells only', () => {
    const pattern: Pattern = {
      width: 3,
      height: 3,
      paletteId: 'hama',
      cells: ['H01', 'H01', null, 'H01', 'H02', null, null, null, 'H02'],
    }
    const filled = floodFill(pattern, 0, 'H05')
    expect(filled.cells).toEqual(['H05', 'H05', null, 'H05', 'H02', null, null, null, 'H02'])
  })

  it('produces a gap-free line between drag points', () => {
    const indices = lineIndices(5, 0, 0, 4, 4)
    expect(indices[0]).toBe(0)
    expect(indices[indices.length - 1]).toBe(24)
    expect(indices).toHaveLength(5)
  })

  it('calculates board count and physical size', () => {
    const pattern = getSamplePattern('cat', 'hama')
    expect(countBoards(pattern)).toBe(1)
    expect(countBoards({ ...pattern, width: 48, height: 48 })).toBe(4)
    expect(physicalSizeCm({ ...pattern, width: 29, height: 29 })).toEqual({ width: 14.5, height: 14.5 })
  })
})

describe('colors', () => {
  it('converts hex to rgb and back', () => {
    expect(hexToRgb('#FF6B57')).toEqual({ r: 255, g: 107, b: 87 })
    expect(rgbToHex({ r: 255, g: 107, b: 87 })).toBe('#FF6B57')
  })

  it('places white near L=100 in Lab space', () => {
    const lab = rgbToLab({ r: 255, g: 255, b: 255 })
    expect(lab.l).toBeGreaterThan(99)
  })

  it('clamps adjustments', () => {
    expect(adjustColor({ r: 250, g: 250, b: 250 }, 40, 40, 50)).toEqual({ r: 255, g: 255, b: 255 })
    expect(adjustColor({ r: 5, g: 5, b: 5 }, -40, 20, 0)).toEqual({ r: 0, g: 0, b: 0 })
  })
})
