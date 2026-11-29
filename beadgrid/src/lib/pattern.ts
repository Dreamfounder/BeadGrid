import { getPalette, type BeadColor, type BeadPalette } from '../data/palettes'
import type { Cell, ColorUsage, Pattern } from '../types'
import { deltaE, hexToRgb, rgbToLab, type LAB, type RGB } from './color'

export interface Matcher {
  palette: BeadPalette
  match: (rgb: RGB) => BeadColor
}

/** Build a reusable nearest-color matcher with precomputed Lab values. */
export function createMatcher(palette: BeadPalette): Matcher {
  const entries = palette.colors.map((color) => ({
    color,
    lab: rgbToLab(hexToRgb(color.hex)),
  }))
  const cache = new Map<number, BeadColor>()

  return {
    palette,
    match(rgb: RGB) {
      const key = (Math.round(rgb.r) << 16) | (Math.round(rgb.g) << 8) | Math.round(rgb.b)
      const cached = cache.get(key)
      if (cached) return cached

      const lab = rgbToLab(rgb)
      let best = entries[0]
      let bestDistance = Number.POSITIVE_INFINITY
      for (const entry of entries) {
        const distance = deltaE(lab, entry.lab)
        if (distance < bestDistance) {
          bestDistance = distance
          best = entry
        }
      }
      cache.set(key, best.color)
      return best.color
    },
  }
}

export function createColorMap(palette: BeadPalette): Map<string, BeadColor> {
  return new Map(palette.colors.map((color) => [color.code, color]))
}

export function nearestBeadColor(hex: string, palette: BeadPalette): BeadColor {
  return createMatcher(palette).match(hexToRgb(hex))
}

export function createEmptyPattern(width: number, height: number, paletteId: string): Pattern {
  return {
    width,
    height,
    cells: Array<Cell>(width * height).fill(null),
    paletteId,
  }
}

export function cellAt(pattern: Pattern, x: number, y: number): Cell {
  if (x < 0 || y < 0 || x >= pattern.width || y >= pattern.height) return null
  return pattern.cells[y * pattern.width + x]
}

export function setCell(pattern: Pattern, index: number, color: Cell): Pattern {
  const cells = pattern.cells.slice()
  cells[index] = color
  return { ...pattern, cells }
}

export function getColorUsage(pattern: Pattern, palette: BeadPalette): ColorUsage[] {
  const colorMap = createColorMap(palette)
  const counts = new Map<string, number>()
  for (const code of pattern.cells) {
    if (!code) continue
    counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([code, count]) => {
      const color = colorMap.get(code)
      return color ? { color, count, index: 0 } : null
    })
    .filter((item): item is ColorUsage => Boolean(item))
    .sort((a, b) => b.count - a.count || a.color.code.localeCompare(b.color.code))
    .map((item, index) => ({ ...item, index: index + 1 }))
}

export function countBeads(pattern: Pattern | null): number {
  if (!pattern) return 0
  let count = 0
  for (const code of pattern.cells) if (code) count++
  return count
}

/** Reduce the number of colors while preserving the most-used shades. */
export function limitColors(
  cells: Cell[],
  palette: BeadPalette,
  maxColors: number,
  matcher = createMatcher(palette),
): Cell[] {
  const counts = new Map<string, number>()
  for (const code of cells) {
    if (!code) continue
    counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  if (counts.size <= maxColors) return cells

  const keep = new Set(
    [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, Math.max(1, maxColors))
      .map(([code]) => code),
  )
  const colorMap = createColorMap(palette)
  const remap = new Map<string, string>()
  for (const code of counts.keys()) {
    if (keep.has(code)) {
      remap.set(code, code)
      continue
    }
    const source = colorMap.get(code)
    if (!source) {
      remap.set(code, [...keep][0])
      continue
    }
    let best = ''
    let bestDistance = Number.POSITIVE_INFINITY
    const sourceLab = rgbToLab(hexToRgb(source.hex))
    for (const keepCode of keep) {
      const target = colorMap.get(keepCode)
      if (!target) continue
      const distance = deltaE(sourceLab, rgbToLab(hexToRgb(target.hex)))
      if (distance < bestDistance) {
        bestDistance = distance
        best = keepCode
      }
    }
    remap.set(code, best || [...keep][0])
  }
  return cells.map((code) => (code ? remap.get(code) ?? code : null))
}

export function makeColorIndexMap(usage: ColorUsage[]): Map<string, number> {
  return new Map(usage.map((item) => [item.color.code, item.index]))
}

export function countBoards(pattern: Pattern, boardSize = 29): number {
  return Math.ceil(pattern.width / boardSize) * Math.ceil(pattern.height / boardSize)
}

export function physicalSizeCm(pattern: Pattern, beadMm = 5): { width: number; height: number } {
  return {
    width: Math.round(pattern.width * beadMm) / 10,
    height: Math.round(pattern.height * beadMm) / 10,
  }
}

/** Flood fill helper used by the editor. */
export function floodFill(pattern: Pattern, startIndex: number, color: Cell): Pattern {
  const target = pattern.cells[startIndex]
  if (target === color) return pattern
  const cells = pattern.cells.slice()
  const width = pattern.width
  const height = pattern.height
  const stack = [startIndex]
  const visited = new Uint8Array(cells.length)

  while (stack.length) {
    const index = stack.pop()
    if (index == null || visited[index]) continue
    if (cells[index] !== target) continue
    visited[index] = 1
    cells[index] = color
    const x = index % width
    const y = Math.floor(index / width)
    if (x > 0) stack.push(index - 1)
    if (x < width - 1) stack.push(index + 1)
    if (y > 0) stack.push(index - width)
    if (y < height - 1) stack.push(index + width)
  }
  return { ...pattern, cells }
}

/** Interpolate a straight line of cells so fast pointer moves leave no gaps. */
export function lineIndices(
  width: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number[] {
  const indices: number[] = []
  let x = x0
  let y = y0
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let error = dx + dy

  for (let guard = 0; guard < 10000; guard++) {
    indices.push(y * width + x)
    if (x === x1 && y === y1) break
    const e2 = 2 * error
    if (e2 >= dy) {
      error += dy
      x += sx
    }
    if (e2 <= dx) {
      error += dx
      y += sy
    }
  }
  return indices
}

export function getPaletteForPattern(pattern: Pattern): BeadPalette {
  return getPalette(pattern.paletteId)
}

export function labForHex(hex: string): LAB {
  return rgbToLab(hexToRgb(hex))
}
