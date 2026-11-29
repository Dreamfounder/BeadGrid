export interface RGB {
  r: number
  g: number
  b: number
}

export interface LAB {
  l: number
  a: number
  b: number
}

export function clamp(value: number, min = 0, max = 255): number {
  return Math.min(max, Math.max(min, value))
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const value = Number.parseInt(full, 16)
  if (!Number.isFinite(value)) return { r: 0, g: 0, b: 0 }
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  }
}

export function rgbToHex({ r, g, b }: RGB): string {
  return '#' + [r, g, b].map((v) => Math.round(clamp(v)).toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** sRGB -> CIE Lab (D65). Used for perceptual palette matching. */
export function rgbToLab({ r, g, b }: RGB): LAB {
  const toLinear = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const rl = toLinear(r)
  const gl = toLinear(g)
  const bl = toLinear(b)

  const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047
  const y = rl * 0.2126 + gl * 0.7152 + bl * 0.0722
  const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  }
}

/** CIE76 color difference. Fast and good enough for screen-to-bead matching. */
export function deltaE(a: LAB, b: LAB): number {
  const dl = a.l - b.l
  const da = a.a - b.a
  const db = a.b - b.b
  return Math.sqrt(dl * dl + da * da + db * db)
}

export function adjustColor(
  rgb: RGB,
  brightness: number,
  contrast: number,
  saturation: number,
): RGB {
  let { r, g, b } = rgb

  if (contrast !== 0) {
    const factor = (259 * (contrast * 2.55 + 255)) / (255 * (259 - contrast * 2.55))
    r = factor * (r - 128) + 128
    g = factor * (g - 128) + 128
    b = factor * (b - 128) + 128
  }

  if (saturation !== 0) {
    const gray = 0.299 * r + 0.587 * g + 0.114 * b
    const factor = 1 + saturation / 100
    r = gray + (r - gray) * factor
    g = gray + (g - gray) * factor
    b = gray + (b - gray) * factor
  }

  if (brightness !== 0) {
    const offset = brightness * 2.55
    r += offset
    g += offset
    b += offset
  }

  return { r: clamp(r), g: clamp(g), b: clamp(b) }
}

export function isLightColor(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62
}

export function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Slightly darken a hex color for bead rims and shadows. */
export function shade(hex: string, amount = 0.18): string {
  const { r, g, b } = hexToRgb(hex)
  return rgbToHex({
    r: r * (1 - amount),
    g: g * (1 - amount),
    b: b * (1 - amount),
  })
}
