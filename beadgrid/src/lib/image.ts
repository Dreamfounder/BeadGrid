import { getPalette } from '../data/palettes'
import type { ConvertSettings, Pattern } from '../types'
import { adjustColor } from './color'
import { createMatcher, limitColors } from './pattern'

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      image.crossOrigin = 'anonymous'
    }
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片加载失败，请换一张图片试试。'))
    image.src = src
  })
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('读取图片失败，请重试。'))
    reader.readAsDataURL(file)
  })
}

/**
 * Downsample the source into the bead grid with high-quality smoothing.
 * Canvas handles the average-downscale well at these small target sizes.
 */
function drawFitted(
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  size: number,
  fit: ConvertSettings['fit'],
) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('当前浏览器不支持 Canvas。')
  canvas.width = size
  canvas.height = size
  ctx.clearRect(0, 0, size, size)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  const iw = image.naturalWidth || image.width
  const ih = image.naturalHeight || image.height
  if (!iw || !ih) throw new Error('图片尺寸无效。')

  if (fit === 'cover') {
    const sourceAspect = iw / ih
    let sx = 0
    let sy = 0
    let sw = iw
    let sh = ih
    if (sourceAspect > 1) {
      sw = ih
      sx = (iw - sw) / 2
    } else if (sourceAspect < 1) {
      sh = iw
      sy = (ih - sh) / 2
    }
    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, size, size)
  } else {
    const scale = Math.min(size / iw, size / ih)
    const dw = iw * scale
    const dh = ih * scale
    ctx.drawImage(image, (size - dw) / 2, (size - dh) / 2, dw, dh)
  }
}

function isBackgroundLike(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const chroma = max - min
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b
  // Pure white and near-white.
  if (max > 228 && chroma < 45) return true
  // Soft grey shadows and cream backdrops connected to the edge.
  if (luminance > 172 && chroma < 38) return true
  return false
}

/** Remove the background connected to the outer edge, including soft shadows. */
function removeEdgeBackground(data: Uint8ClampedArray, size: number) {
  const total = size * size
  const flagged = new Uint8Array(total)
  const visited = new Uint8Array(total)
  const queue: number[] = []

  for (let i = 0; i < total; i++) {
    const p = i * 4
    const alpha = data[p + 3]
    if (alpha < 20 || isBackgroundLike(data[p], data[p + 1], data[p + 2])) {
      flagged[i] = 1
    }
  }

  for (let x = 0; x < size; x++) {
    queue.push(x, (size - 1) * size + x)
  }
  for (let y = 0; y < size; y++) {
    queue.push(y * size, y * size + size - 1)
  }

  while (queue.length) {
    const index = queue.pop()
    if (index == null || visited[index] || !flagged[index]) continue
    visited[index] = 1
    data[index * 4 + 3] = 0
    const x = index % size
    const y = Math.floor(index / size)
    if (x > 0) queue.push(index - 1)
    if (x < size - 1) queue.push(index + 1)
    if (y > 0) queue.push(index - size)
    if (y < size - 1) queue.push(index + size)
  }

  // A second erosion pass from the transparent area removes soft shadow
  // islands that were fenced in by the subject.
  const edgeQueue: number[] = []
  for (let i = 0; i < total; i++) {
    if (data[i * 4 + 3] !== 0) continue
    const x = i % size
    const y = Math.floor(i / size)
    if (x > 0 && flagged[i - 1]) edgeQueue.push(i - 1)
    if (x < size - 1 && flagged[i + 1]) edgeQueue.push(i + 1)
    if (y > 0 && flagged[i - size]) edgeQueue.push(i - size)
    if (y < size - 1 && flagged[i + size]) edgeQueue.push(i + size)
  }
  while (edgeQueue.length) {
    const index = edgeQueue.pop()
    if (index == null || !flagged[index] || data[index * 4 + 3] === 0) continue
    data[index * 4 + 3] = 0
    const x = index % size
    const y = Math.floor(index / size)
    if (x > 0) edgeQueue.push(index - 1)
    if (x < size - 1) edgeQueue.push(index + 1)
    if (y > 0) edgeQueue.push(index - size)
    if (y < size - 1) edgeQueue.push(index + size)
  }
}

/** Light unsharp mask at sampling resolution so small features survive. */
function sharpenImageData(data: Uint8ClampedArray, size: number, amount = 0.35) {
  const source = new Uint8ClampedArray(data)
  const at = (x: number, y: number, channel: number) =>
    source[(Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))) * 4 + channel]

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4
      if (source[p + 3] < 16) continue
      for (let channel = 0; channel < 3; channel++) {
        const center = source[p + channel]
        const blur = (
          at(x - 1, y - 1, channel) + at(x, y - 1, channel) + at(x + 1, y - 1, channel) +
          at(x - 1, y, channel) + center + at(x + 1, y, channel) +
          at(x - 1, y + 1, channel) + at(x, y + 1, channel) + at(x + 1, y + 1, channel)
        ) / 9
        data[p + channel] = Math.max(0, Math.min(255, center * (1 + amount) - blur * amount))
      }
    }
  }
}

export function imageToPattern(
  image: HTMLImageElement,
  settings: ConvertSettings,
): Pattern {
  const palette = getPalette(settings.paletteId)
  const matcher = createMatcher(palette)
  const size = Math.round(settings.gridSize)
  // Work at 4x the bead grid, then sample a small neighborhood per bead. This
  // keeps eyes, outlines and small highlights that a single downscale would blur.
  const sampleScale = 4
  const sampleSize = size * sampleScale
  const canvas = document.createElement('canvas')
  drawFitted(image, canvas, sampleSize, settings.fit)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('当前浏览器不支持 Canvas。')
  const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize)
  const data = imageData.data

  if (settings.removeBackground) {
    removeEdgeBackground(data, sampleSize)
  }

  // Apply the tone adjustments at full sampling resolution. Doing it before
  // averaging makes edges and small details survive the downsample.
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 16) continue
    const adjusted = adjustColor(
      { r: data[i], g: data[i + 1], b: data[i + 2] },
      settings.brightness,
      settings.contrast,
      settings.saturation,
    )
    data[i] = adjusted.r
    data[i + 1] = adjusted.g
    data[i + 2] = adjusted.b
  }

  sharpenImageData(data, sampleSize, 0.38)

  const cells = Array<string | null>(size * size).fill(null)
  const sigma = sampleScale * 0.33
  const centerOffset = (sampleScale - 1) / 2
  const centerRadius = Math.max(1, Math.round(sampleScale / 4))

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let weightSum = 0
      let rSum = 0
      let gSum = 0
      let bSum = 0
      let coverage = 0
      let minLuma = 255
      let maxLuma = 0
      let centerR = 0
      let centerG = 0
      let centerB = 0
      let centerWeight = 0
      let centerLuma = 0
      let centerCount = 0

      for (let sy = 0; sy < sampleScale; sy++) {
        for (let sx = 0; sx < sampleScale; sx++) {
          const px = x * sampleScale + sx
          const py = y * sampleScale + sy
          const p = (py * sampleSize + px) * 4
          const alpha = data[p + 3] / 255
          if (alpha <= 0.08) continue
          const dx = sx - centerOffset
          const dy = sy - centerOffset
          const spatial = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma))
          const weight = spatial * alpha
          const luma = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]

          weightSum += weight
          rSum += data[p] * weight
          gSum += data[p + 1] * weight
          bSum += data[p + 2] * weight
          coverage += alpha
          minLuma = Math.min(minLuma, luma)
          maxLuma = Math.max(maxLuma, luma)

          if (
            Math.abs(dx) <= centerRadius &&
            Math.abs(dy) <= centerRadius
          ) {
            centerR += data[p]
            centerG += data[p + 1]
            centerB += data[p + 2]
            centerLuma += luma
            centerCount++
          }
        }
      }

      if (weightSum < 0.08 || coverage / (sampleScale * sampleScale) < 0.08) {
        continue
      }

      let color = {
        r: rSum / weightSum,
        g: gSum / weightSum,
        b: bSum / weightSum,
      }

      if (centerCount > 0) {
        centerR /= centerCount
        centerG /= centerCount
        centerB /= centerCount
        centerLuma /= centerCount
        centerWeight = maxLuma - minLuma > 58 ? 0.38 : maxLuma - minLuma > 32 ? 0.22 : 0.1
        if (Math.abs(centerLuma - (0.299 * color.r + 0.587 * color.g + 0.114 * color.b)) > 18) {
          centerWeight = Math.max(centerWeight, 0.28)
        }
        color = {
          r: color.r * (1 - centerWeight) + centerR * centerWeight,
          g: color.g * (1 - centerWeight) + centerG * centerWeight,
          b: color.b * (1 - centerWeight) + centerB * centerWeight,
        }
      }

      cells[y * size + x] = matcher.match(color).code
    }
  }

  const limited = settings.maxColors < palette.colors.length
    ? limitColors(cells, palette, settings.maxColors, matcher)
    : cells

  let result = limited
  if (settings.outline) {
    const used = new Set(result.filter((cell): cell is string => Boolean(cell)))
    let outlineCode: string | null = null
    let bestScore = Number.POSITIVE_INFINITY
    let darkest = Number.POSITIVE_INFINITY
    for (const color of palette.colors) {
      if (!used.has(color.code)) continue
      const rgb = color.hex
      const r = Number.parseInt(rgb.slice(1, 3), 16)
      const g = Number.parseInt(rgb.slice(3, 5), 16)
      const b = Number.parseInt(rgb.slice(5, 7), 16)
      const luma = 0.299 * r + 0.587 * g + 0.114 * b
      const chroma = Math.max(r, g, b) - Math.min(r, g, b)
      // Prefer a dark, low-saturation bead for the outline instead of a vivid red.
      const score = luma + chroma * 0.5
      darkest = Math.min(darkest, luma)
      if (score < bestScore) {
        bestScore = score
        outlineCode = color.code
      }
    }
    if (outlineCode && darkest < 170) {
      const outlined = result.slice()
      // Close the outer silhouette against the transparent background. Internal
      // color-boundary outlining is too noisy on photos, so keep it to the edge.
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const index = y * size + x
          if (!result[index]) continue
          const edge =
            (x > 0 && !result[index - 1]) ||
            (x < size - 1 && !result[index + 1]) ||
            (y > 0 && !result[index - size]) ||
            (y < size - 1 && !result[index + size])
          if (edge) outlined[index] = outlineCode
        }
      }
      result = outlined
    }
  }

  return {
    width: size,
    height: size,
    cells: result,
    paletteId: palette.id,
  }
}
