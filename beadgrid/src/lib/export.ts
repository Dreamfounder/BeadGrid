import type { BeadPalette } from '../data/palettes'
import type { ColorUsage, Pattern } from '../types'
import {
  drawBeadArt,
  drawBlueprint,
  drawRulers,
} from './draw'
import {
  countBeads,
  countBoards,
  createColorMap,
  physicalSizeCm,
} from './pattern'

const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'

function cssNumber(value: number): string {
  return new Intl.NumberFormat('zh-CN').format(value)
}

function safeName(name: string): string {
  return (name || '拼豆图纸').replace(/[\\/:*?"<>|]/g, '-').slice(0, 42)
}

function downloadUrl(url: string, filename: string) {
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    downloadUrl(url, filename)
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  }, 'image/png')
}

export interface ExportMeta {
  pattern: Pattern
  palette: BeadPalette
  name: string
  usage: ColorUsage[]
}

function legendColumns(width: number, count: number): number {
  return Math.max(1, Math.min(6, count, Math.max(1, Math.floor(width / 230))))
}

function drawLegend(
  ctx: CanvasRenderingContext2D,
  usage: ColorUsage[],
  x: number,
  y: number,
  width: number,
) {
  const columns = legendColumns(width, usage.length)
  const gap = 16
  const itemWidth = (width - gap * (columns - 1)) / columns
  const rowHeight = 34

  usage.forEach((item, index) => {
    const col = index % columns
    const row = Math.floor(index / columns)
    const ix = x + col * (itemWidth + gap)
    const iy = y + row * rowHeight

    ctx.fillStyle = item.color.hex
    ctx.strokeStyle = 'rgba(54,43,30,0.24)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(ix + 2, iy + 3, 20, 20, 5)
    ctx.fill()
    ctx.stroke()

    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#2D2922'
    ctx.font = `800 11px ${FONT}`
    ctx.fillText(item.color.code, ix + 30, iy + 10.5)
    const codeWidth = ctx.measureText(item.color.code).width

    ctx.fillStyle = '#4A4034'
    ctx.font = `700 9.5px ${FONT}`
    ctx.fillText(`${cssNumber(item.count)} 颗`, ix + 30 + codeWidth + 8, iy + 10.5)

    ctx.fillStyle = '#7B7063'
    ctx.font = `500 8.5px ${FONT}`
    ctx.fillText(item.color.name.slice(0, 22), ix + 30, iy + 23)
  })

  return Math.ceil(usage.length / columns) * rowHeight
}

/** Print-ready chart: title, four-side coordinates, color-code grid, legend. */
export function renderBlueprintCanvas(meta: ExportMeta): HTMLCanvasElement {
  const { pattern, palette, name, usage } = meta
  const maxDim = Math.max(pattern.width, pattern.height)
  const cell = Math.min(38, Math.max(10, Math.floor(1240 / maxDim)))
  const gridW = pattern.width * cell
  const gridH = pattern.height * cell
  const width = Math.max(1080, gridW + 190)
  const margin = 56
  const gridX = 108
  const gridY = 188
  const legendWidth = width - margin * 2
  const columns = legendColumns(legendWidth, usage.length)
  const legendRows = Math.ceil(usage.length / columns)
  const legendHeight = legendRows * 34
  const height = gridY + gridH + 96 + legendHeight + 72
  const dpr = 2

  const canvas = document.createElement('canvas')
  canvas.width = width * dpr
  canvas.height = height * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.scale(dpr, dpr)

  ctx.fillStyle = '#FBF7EF'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#FF6B57'
  ctx.fillRect(0, 0, width, 8)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#E2543F'
  ctx.font = `800 11px ${FONT}`
  ctx.fillText('BEADGRID · 拼豆图纸', margin, 42)

  ctx.fillStyle = '#2D2922'
  ctx.font = `900 ${Math.min(34, Math.max(24, width / 40))}px ${FONT}`
  const title = name || '未命名图纸'
  ctx.fillText(title.length > 24 ? `${title.slice(0, 24)}…` : title, margin, 82)

  const metaY = 108
  ctx.font = `600 12px ${FONT}`
  ctx.fillStyle = '#7B7063'
  ctx.fillText(
    `${pattern.width} × ${pattern.height} 格   ·   ${cssNumber(countBeads(pattern))} 颗豆   ·   ${usage.length} 种颜色   ·   ${countBoards(pattern)} 块 29×29 板`,
    margin,
    metaY,
  )

  const physical = physicalSizeCm(pattern)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#9A8E7E'
  ctx.font = `500 11px ${FONT}`
  ctx.fillText(`成品约 ${physical.width} × ${physical.height} cm（5mm 豆）`, width - margin, metaY)

  ctx.save()
  ctx.translate(gridX, gridY)
  const colors = createColorMap(palette)
  drawBlueprint(ctx, pattern, colors, cell, {
    showGrid: true,
    labelMode: 'code',
    paletteId: palette.id,
    background: '#FFFFFF',
  })
  ctx.restore()
  drawRulers(ctx, pattern, cell, gridX, gridY, '#6F6253', { sides: 'all' })

  const legendY = gridY + gridH + 58
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#2D2922'
  ctx.font = `800 17px ${FONT}`
  ctx.fillText('用色清单', margin, legendY)
  ctx.fillStyle = '#8A7D6E'
  ctx.font = `500 11px ${FONT}`
  ctx.textAlign = 'right'
  ctx.fillText(
    palette.id === 'hama'
      ? '格内为色号 · Hama 省略 H 前缀 · 按用量排序'
      : '格内为色号 · 按用量排序',
    width - margin,
    legendY,
  )
  drawLegend(ctx, usage, margin, legendY + 22, legendWidth)

  const footerY = height - 28
  ctx.textAlign = 'left'
  ctx.fillStyle = '#9A8E7E'
  ctx.font = `500 10px ${FONT}`
  ctx.fillText('色号为屏幕近似值，请以实物色卡为准。', margin, footerY)
  ctx.textAlign = 'right'
  ctx.fillText('由豆格 BeadGrid 生成 · 免费开源', width - margin, footerY)

  return canvas
}

/** Shareable “beads on a board” image. */
export function renderBeadExportCanvas(meta: ExportMeta): HTMLCanvasElement {
  const { pattern, palette, name } = meta
  const maxDim = Math.max(pattern.width, pattern.height)
  const cell = Math.min(46, Math.max(10, Math.floor(1420 / maxDim)))
  const gridW = pattern.width * cell
  const gridH = pattern.height * cell
  const width = Math.max(640, gridW + 112)
  const height = gridH + 178
  const dpr = 2

  const canvas = document.createElement('canvas')
  canvas.width = width * dpr
  canvas.height = height * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.scale(dpr, dpr)

  ctx.fillStyle = '#F8F1E4'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#2D2922'
  ctx.font = `900 24px ${FONT}`
  ctx.textAlign = 'left'
  ctx.fillText(name || '我的拼豆图纸', 56, 56)
  ctx.fillStyle = '#7B7063'
  ctx.font = `500 11px ${FONT}`
  ctx.fillText(
    `${pattern.width} × ${pattern.height}   ·   ${cssNumber(countBeads(pattern))} 颗   ·   ${meta.usage.length} 色`,
    56,
    78,
  )

  ctx.save()
  ctx.translate(56, 108)
  const colors = createColorMap(palette)
  drawBeadArt(ctx, pattern, colors, cell, { background: '#F1E7D5' })
  ctx.restore()

  ctx.fillStyle = '#9A8E7E'
  ctx.font = `500 10px ${FONT}`
  ctx.fillText('豆格 BeadGrid', 56, height - 26)
  ctx.textAlign = 'right'
  ctx.fillText('AI 生成 · 本地处理', width - 56, height - 26)

  return canvas
}

export function exportBlueprintPNG(meta: ExportMeta) {
  const canvas = renderBlueprintCanvas(meta)
  downloadCanvas(canvas, `${safeName(meta.name)}-图纸.png`)
}

export function exportBeadPNG(meta: ExportMeta) {
  const canvas = renderBeadExportCanvas(meta)
  downloadCanvas(canvas, `${safeName(meta.name)}-效果图.png`)
}

function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`
}

export function exportCSV(meta: ExportMeta) {
  const { pattern, palette, name, usage } = meta
  const total = countBeads(pattern) || 1
  const rows: string[] = [
    '豆格 BeadGrid 材料清单',
    `图纸,${csvEscape(name || '未命名图纸')}`,
    `尺寸,${pattern.width} × ${pattern.height}`,
    `总豆数,${countBeads(pattern)}`,
    `颜色数,${usage.length}`,
    `色卡,${csvEscape(palette.name)}`,
    `生成时间,${new Date().toLocaleString('zh-CN')}`,
    '',
    '序号,色号,颜色名称,HEX,数量,占比',
  ]
  for (const item of usage) {
    rows.push(
      [
        item.index,
        csvEscape(item.color.code),
        csvEscape(item.color.name),
        item.color.hex,
        item.count,
        `${((item.count / total) * 100).toFixed(1)}%`,
      ].join(','),
    )
  }
  const blob = new Blob([`\uFEFF${rows.join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  downloadUrl(url, `${safeName(name)}-材料清单.csv`)
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return map[char]
  })
}

export function printPattern(meta: ExportMeta) {
  const canvas = renderBlueprintCanvas(meta)
  const dataUrl = canvas.toDataURL('image/png')
  const rows = meta.usage
    .map(
      (item) => `<tr>
        <td><span class="idx">${item.index}</span><span class="swatch" style="background:${item.color.hex}"></span>${escapeHtml(item.color.code)}</td>
        <td>${escapeHtml(item.color.name)}</td>
        <td>${item.color.hex}</td>
        <td class="num">${cssNumber(item.count)}</td>
      </tr>`,
    )
    .join('')

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(meta.name)} · 拼豆图纸</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ${FONT}; color: #2d2922; background: #fff; }
  .sheet { max-width: 180mm; margin: 0 auto; }
  img { width: 100%; height: auto; display: block; border: 1px solid #e4d9c8; border-radius: 6px; }
  h1 { font-size: 16pt; margin: 0 0 2mm; }
  p { color: #7b7063; font-size: 9pt; margin: 0 0 4mm; }
  table { width: 100%; border-collapse: collapse; margin-top: 6mm; font-size: 9pt; }
  th, td { border-bottom: 1px solid #e9dfd1; padding: 2mm 1.5mm; text-align: left; }
  th { color: #7b7063; font-weight: 600; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .idx { display: inline-block; min-width: 5mm; color: #9a8e7e; font-size: 8pt; }
  .swatch { display: inline-block; width: 4mm; height: 4mm; border-radius: 1mm; margin: 0 1.5mm 0 0; vertical-align: -0.5mm; border: 1px solid rgba(0,0,0,.12); }
  .note { margin-top: 4mm; font-size: 8pt; color: #9a8e7e; }
</style>
</head>
<body>
  <div class="sheet">
    <h1>${escapeHtml(meta.name || '拼豆图纸')}</h1>
    <p>${meta.pattern.width} × ${meta.pattern.height} 格 · ${cssNumber(countBeads(meta.pattern))} 颗豆 · ${meta.usage.length} 色 · ${escapeHtml(meta.palette.name)} 色卡</p>
    <img src="${dataUrl}" alt="拼豆图纸" />
    <table>
      <thead><tr><th>色号</th><th>颜色</th><th>HEX</th><th class="num">数量</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="note">色号为屏幕近似值，请以实物色卡为准。图纸由豆格 BeadGrid 生成。</p>
  </div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.srcdoc = html
  iframe.onload = () => {
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
      } catch {
        // The browser may block printing; the user can still export PNG.
      }
    }, 500)
  }
  document.body.appendChild(iframe)
  window.setTimeout(() => iframe.remove(), 120_000)
}
