import type { BeadColor } from '../data/palettes'
import type { Pattern } from '../types'
import { isLightColor, shade } from './color'

export interface BeadDrawOptions {
  background?: string
  showPegs?: boolean
  boardEvery?: number
}

export interface BlueprintDrawOptions {
  background?: string
  showNumbers?: boolean
  showGrid?: boolean
  showBoardLines?: boolean
  colorIndex?: Map<string, number>
  labelMode?: 'code' | 'index' | 'none'
  paletteId?: string
  boardEvery?: number
}

export interface RulerOptions {
  step?: number
  sides?: 'all' | 'top-left'
}

/** Perler's long product code can be shortened; Hama can drop its H prefix. */
export function shortBeadCode(code: string, paletteId = ''): string {
  const perler = /^\d{2,3}-(\d+)$/.exec(code)
  if (perler) return perler[1]
  if (paletteId === 'hama' && /^H\d{2,3}$/.test(code)) return code.slice(1)
  return code
}

function drawBoardSeparators(
  ctx: CanvasRenderingContext2D,
  pattern: Pattern,
  cell: number,
  boardEvery: number,
) {
  const { width, height } = pattern
  ctx.save()
  ctx.strokeStyle = 'rgba(226, 84, 63, 0.62)'
  ctx.lineWidth = Math.max(1, cell * 0.055)
  ctx.setLineDash([Math.max(4, cell * 0.34), Math.max(3, cell * 0.24)])
  ctx.beginPath()
  for (let x = boardEvery; x < width; x += boardEvery) {
    ctx.moveTo(x * cell, 0)
    ctx.lineTo(x * cell, height * cell)
  }
  for (let y = boardEvery; y < height; y += boardEvery) {
    ctx.moveTo(0, y * cell)
    ctx.lineTo(width * cell, y * cell)
  }
  ctx.stroke()
  ctx.restore()
}

/** Render the charming “actual beads on a pegboard” view. */
export function drawBeadArt(
  ctx: CanvasRenderingContext2D,
  pattern: Pattern,
  colors: Map<string, BeadColor>,
  cell: number,
  options: BeadDrawOptions = {},
) {
  const background = options.background ?? '#F1E7D5'
  const width = pattern.width * cell
  const height = pattern.height * cell
  ctx.save()
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)

  if (options.showPegs !== false) {
    const radius = Math.max(0.7, cell * 0.07)
    ctx.fillStyle = 'rgba(85, 68, 42, 0.16)'
    for (let y = 0; y < pattern.height; y++) {
      for (let x = 0; x < pattern.width; x++) {
        ctx.beginPath()
        ctx.arc(x * cell + cell / 2, y * cell + cell / 2, radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  const beadRadius = cell * 0.43
  const holeRadius = cell * 0.135
  for (let y = 0; y < pattern.height; y++) {
    for (let x = 0; x < pattern.width; x++) {
      const code = pattern.cells[y * pattern.width + x]
      if (!code) continue
      const color = colors.get(code)
      if (!color) continue
      const cx = x * cell + cell / 2
      const cy = y * cell + cell / 2

      ctx.beginPath()
      ctx.arc(cx, cy, beadRadius, 0, Math.PI * 2)
      ctx.fillStyle = color.hex
      ctx.fill()
      ctx.strokeStyle = shade(color.hex, 0.23)
      ctx.lineWidth = Math.max(0.5, cell * 0.035)
      ctx.stroke()

      if (cell >= 4) {
        ctx.beginPath()
        ctx.arc(cx, cy, holeRadius, 0, Math.PI * 2)
        ctx.fillStyle = background
        ctx.fill()
      }

      if (cell >= 7) {
        ctx.beginPath()
        ctx.arc(cx - cell * 0.13, cy - cell * 0.15, cell * 0.1, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255,255,255,0.33)'
        ctx.fill()
      }
    }
  }

  drawBoardSeparators(ctx, pattern, cell, options.boardEvery ?? 29)
  ctx.strokeStyle = 'rgba(66, 52, 34, 0.35)'
  ctx.lineWidth = 1
  ctx.setLineDash([])
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1)
  ctx.restore()
}

/** Render a print-friendly chart with grid, rulers and numbered colors. */
export function drawBlueprint(
  ctx: CanvasRenderingContext2D,
  pattern: Pattern,
  colors: Map<string, BeadColor>,
  cell: number,
  options: BlueprintDrawOptions = {},
) {
  const background = options.background ?? '#FFFFFF'
  const width = pattern.width * cell
  const height = pattern.height * cell
  const showGrid = options.showGrid !== false
  const boardEvery = options.boardEvery ?? 29
  const labelMode =
    options.labelMode ?? (options.showNumbers === false ? 'none' : 'code')

  ctx.save()
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)

  for (let y = 0; y < pattern.height; y++) {
    for (let x = 0; x < pattern.width; x++) {
      const code = pattern.cells[y * pattern.width + x]
      if (!code) continue
      const color = colors.get(code)
      if (!color) continue
      ctx.fillStyle = color.hex
      ctx.fillRect(x * cell, y * cell, cell, cell)
    }
  }

  if (showGrid) {
    for (let x = 1; x < pattern.width; x++) {
      const major = x % 5 === 0
      ctx.beginPath()
      ctx.strokeStyle = major ? 'rgba(73, 58, 38, 0.42)' : 'rgba(73, 58, 38, 0.16)'
      ctx.lineWidth = major ? Math.max(1, cell * 0.04) : Math.max(0.4, cell * 0.018)
      ctx.moveTo(x * cell, 0)
      ctx.lineTo(x * cell, height)
      ctx.stroke()
    }
    for (let y = 1; y < pattern.height; y++) {
      const major = y % 5 === 0
      ctx.beginPath()
      ctx.strokeStyle = major ? 'rgba(73, 58, 38, 0.42)' : 'rgba(73, 58, 38, 0.16)'
      ctx.lineWidth = major ? Math.max(1, cell * 0.04) : Math.max(0.4, cell * 0.018)
      ctx.moveTo(0, y * cell)
      ctx.lineTo(width, y * cell)
      ctx.stroke()
    }
  }

  if (labelMode !== 'none' && cell >= 8) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    for (let y = 0; y < pattern.height; y++) {
      for (let x = 0; x < pattern.width; x++) {
        const code = pattern.cells[y * pattern.width + x]
        if (!code) continue
        const color = colors.get(code)
        if (!color) continue
        let label = ''
        if (labelMode === 'index') {
          const index = options.colorIndex?.get(code)
          if (index == null) continue
          label = String(index)
        } else {
          label = shortBeadCode(code, options.paletteId)
        }
        const fontSize = Math.max(
          4.5,
          Math.min(cell * 0.43, (cell * 0.84) / (label.length * 0.57)),
        )
        if (fontSize < 4.5) continue
        ctx.font = `700 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`
        const light = isLightColor(color.hex)
        const px = x * cell + cell / 2
        const py = y * cell + cell / 2 + 0.4
        if (cell >= 10) {
          ctx.strokeStyle = light ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.28)'
          ctx.lineWidth = Math.max(0.8, cell * 0.055)
          ctx.strokeText(label, px, py)
        }
        ctx.fillStyle = light ? 'rgba(35, 28, 20, 0.86)' : 'rgba(255, 253, 248, 0.95)'
        ctx.fillText(label, px, py)
      }
    }
  }

  if (options.showBoardLines) {
    drawBoardSeparators(ctx, pattern, cell, boardEvery)
  }
  ctx.setLineDash([])
  ctx.strokeStyle = 'rgba(53, 42, 29, 0.75)'
  ctx.lineWidth = Math.max(1, cell * 0.06)
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1)
  ctx.restore()
}

/** Draw coordinate rulers around a blueprint grid. */
export function drawRulers(
  ctx: CanvasRenderingContext2D,
  pattern: Pattern,
  cell: number,
  offsetX: number,
  offsetY: number,
  color = '#6E6355',
  options: RulerOptions = {},
) {
  const width = pattern.width * cell
  const height = pattern.height * cell
  const step =
    options.step ??
    (pattern.width <= 32 ? 1 : pattern.width <= 48 ? 2 : 5)
  const allSides = options.sides !== 'top-left'
  const fontSize = Math.max(8, Math.min(11, cell * 0.52))
  const tick = Math.min(5, Math.max(3, cell * 0.3))

  ctx.save()
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.font = `500 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`

  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  for (let x = step; x <= pattern.width; x += step) {
    const px = offsetX + (x - 0.5) * cell
    ctx.fillText(String(x), px, offsetY - 7)
    ctx.beginPath()
    ctx.moveTo(px, offsetY - tick)
    ctx.lineTo(px, offsetY - 1)
    ctx.stroke()
  }

  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (let y = step; y <= pattern.height; y += step) {
    const py = offsetY + (y - 0.5) * cell
    ctx.fillText(String(y), offsetX - 7, py)
    ctx.beginPath()
    ctx.moveTo(offsetX - tick, py)
    ctx.lineTo(offsetX - 1, py)
    ctx.stroke()
  }

  if (allSides) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    for (let x = step; x <= pattern.width; x += step) {
      const px = offsetX + (x - 0.5) * cell
      ctx.fillText(String(x), px, offsetY + height + 7)
      ctx.beginPath()
      ctx.moveTo(px, offsetY + height + 1)
      ctx.lineTo(px, offsetY + height + tick)
      ctx.stroke()
    }

    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (let y = step; y <= pattern.height; y += step) {
      const py = offsetY + (y - 0.5) * cell
      ctx.fillText(String(y), offsetX + width + 7, py)
      ctx.beginPath()
      ctx.moveTo(offsetX + width + 1, py)
      ctx.lineTo(offsetX + width + tick, py)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** High-quality offscreen thumbnails for the project library. */
export function renderThumbnail(pattern: Pattern, colors: Map<string, BeadColor>, size = 280): string {
  const canvas = document.createElement('canvas')
  const dpr = 2
  canvas.width = size * dpr
  canvas.height = size * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  ctx.scale(dpr, dpr)
  const cell = Math.min(size / pattern.width, size / pattern.height)
  const ox = (size - pattern.width * cell) / 2
  const oy = (size - pattern.height * cell) / 2
  ctx.fillStyle = '#F3EAD9'
  ctx.fillRect(0, 0, size, size)
  ctx.translate(ox, oy)
  drawBoardSeparators(ctx, pattern, cell, 29)
  const radius = cell * 0.43
  for (let y = 0; y < pattern.height; y++) {
    for (let x = 0; x < pattern.width; x++) {
      const code = pattern.cells[y * pattern.width + x]
      if (!code) continue
      const color = colors.get(code)
      if (!color) continue
      ctx.beginPath()
      ctx.arc(x * cell + cell / 2, y * cell + cell / 2, radius, 0, Math.PI * 2)
      ctx.fillStyle = color.hex
      ctx.fill()
    }
  }
  return canvas.toDataURL('image/webp', 0.86)
}
