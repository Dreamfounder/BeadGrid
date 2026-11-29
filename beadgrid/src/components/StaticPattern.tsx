import { useEffect, useRef } from 'react'
import type { BeadPalette } from '../data/palettes'
import type { Pattern } from '../types'
import { drawBeadArt } from '../lib/draw'
import { createColorMap } from '../lib/pattern'

interface StaticPatternProps {
  pattern: Pattern
  palette: BeadPalette
  className?: string
  maxCell?: number
  label?: string
}

/** Responsive, non-interactive bead preview rendered on a canvas. */
export function StaticPattern({ pattern, palette, className, maxCell = 42, label }: StaticPatternProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return
    let frame = 0
    const colors = createColorMap(palette)

    const draw = () => {
      const available = host.clientWidth || 320
      const cell = Math.max(2, Math.min(maxCell, available / Math.max(pattern.width, pattern.height)))
      const cssW = Math.round(pattern.width * cell)
      const cssH = Math.round(pattern.height * cell)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.max(1, Math.round(cssW * dpr))
      canvas.height = Math.max(1, Math.round(cssH * dpr))
      canvas.style.width = `${cssW}px`
      canvas.style.height = `${cssH}px`
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cssW, cssH)
      drawBeadArt(ctx, pattern, colors, cell, { showPegs: cell >= 5 })
    }

    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    }
    schedule()
    const observer = new ResizeObserver(schedule)
    observer.observe(host)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [maxCell, palette, pattern])

  return (
    <div ref={hostRef} className={`static-pattern ${className ?? ''}`}>
      <canvas ref={canvasRef} role="img" aria-label={label ?? `${pattern.width} × ${pattern.height} 拼豆预览`} />
    </div>
  )
}
