import { useEffect, useRef, useState } from 'react'
import type { BeadPalette } from '../data/palettes'
import type { Cell, Pattern, Tool, ViewMode } from '../types'
import { createColorMap, floodFill, lineIndices } from '../lib/pattern'
import { drawBeadArt, drawBlueprint, drawRulers } from '../lib/draw'

interface BeadEditorProps {
  pattern: Pattern
  palette: BeadPalette
  view: ViewMode
  zoom: number
  tool: Tool
  activeColor: string
  onStrokeStart: () => void
  onCellsChange: (cells: Cell[]) => void
  onPickColor: (code: string) => void
  onHover: (position: { x: number; y: number } | null) => void
}

interface Point {
  x: number
  y: number
}

export function BeadEditor({
  pattern,
  palette,
  view,
  zoom,
  tool,
  activeColor,
  onStrokeStart,
  onCellsChange,
  onPickColor,
  onHover,
}: BeadEditorProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [viewport, setViewport] = useState({ width: 720, height: 620 })
  const [hover, setHover] = useState<Point | null>(null)
  const paintingRef = useRef(false)
  const workingRef = useRef<Cell[] | null>(null)
  const lastPointRef = useRef<Point | null>(null)
  const lastHoverKeyRef = useRef('')

  useEffect(() => {
    const element = viewportRef.current
    if (!element) return
    const measure = () => {
      setViewport({
        width: Math.max(280, element.clientWidth),
        height: Math.max(300, element.clientHeight),
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const padding = 44
  const ruler = view === 'blueprint' ? 30 : 0
  const fitCell = Math.max(
    4,
    Math.min(
      46,
      Math.min(
        (viewport.width - padding - ruler * 2) / pattern.width,
        (viewport.height - padding - ruler * 2) / pattern.height,
      ),
    ),
  )
  const cell = fitCell * zoom
  const gridWidth = pattern.width * cell
  const gridHeight = pattern.height * cell
  const cssWidth = Math.round(gridWidth + ruler * 2)
  const cssHeight = Math.round(gridHeight + ruler * 2)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const maxSide = Math.max(cssWidth, cssHeight, 1)
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1, 4096 / maxSide))
    canvas.width = Math.max(1, Math.round(cssWidth * dpr))
    canvas.height = Math.max(1, Math.round(cssHeight * dpr))
    canvas.style.width = `${cssWidth}px`
    canvas.style.height = `${cssHeight}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, cssWidth, cssHeight)
    const colors = createColorMap(palette)

    if (view === 'beads') {
      drawBeadArt(ctx, pattern, colors, cell, { showPegs: cell >= 5 })
    } else {
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, cssWidth, cssHeight)
      ctx.save()
      ctx.translate(ruler, ruler)
      drawBlueprint(ctx, pattern, colors, cell, {
        showGrid: true,
        labelMode: 'code',
        paletteId: palette.id,
      })
      ctx.restore()
      drawRulers(ctx, pattern, cell, ruler, ruler, '#6F6253', { sides: 'all' })
    }

    if (hover) {
      ctx.save()
      ctx.strokeStyle = '#FF5A45'
      ctx.lineWidth = Math.max(1.5, cell * 0.09)
      ctx.setLineDash([])
      ctx.strokeRect(
        ruler + hover.x * cell + 1,
        ruler + hover.y * cell + 1,
        Math.max(1, cell - 2),
        Math.max(1, cell - 2),
      )
      ctx.restore()
    }
  }, [cell, cssHeight, cssWidth, hover, palette, pattern, ruler, view])

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>): Point | null => {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.floor((event.clientX - rect.left - ruler) / cell)
    const y = Math.floor((event.clientY - rect.top - ruler) / cell)
    if (x < 0 || y < 0 || x >= pattern.width || y >= pattern.height) return null
    return { x, y }
  }

  const emitHover = (point: Point | null) => {
    const key = point ? `${point.x}:${point.y}` : ''
    if (key === lastHoverKeyRef.current) return
    lastHoverKeyRef.current = key
    setHover(point)
    onHover(point)
  }

  const paintIndex = (index: number, value: Cell) => {
    const working = workingRef.current
    if (!working || working[index] === value) return
    working[index] = value
    onCellsChange(working.slice())
  }

  const beginPaint = (event: React.PointerEvent<HTMLCanvasElement>, point: Point) => {
    const index = point.y * pattern.width + point.x
    const code = pattern.cells[index]
    const picking = tool === 'picker' || event.altKey
    const erasing = event.button === 2 || tool === 'eraser'

    if (picking) {
      if (code) onPickColor(code)
      return
    }

    if (tool === 'fill' && !erasing) {
      onStrokeStart()
      const next = floodFill(pattern, index, activeColor)
      onCellsChange(next.cells)
      return
    }

    onStrokeStart()
    workingRef.current = pattern.cells.slice()
    paintingRef.current = true
    lastPointRef.current = point
    event.currentTarget.setPointerCapture(event.pointerId)
    paintIndex(index, erasing ? null : activeColor)
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 2) return
    const point = pointFromEvent(event)
    if (!point) return
    event.preventDefault()
    emitHover(point)
    beginPaint(event, point)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = pointFromEvent(event)
    emitHover(point)
    if (!paintingRef.current || !point || !workingRef.current) return
    const previous = lastPointRef.current
    if (!previous) {
      lastPointRef.current = point
      return
    }
    const erasing = event.buttons === 2 || tool === 'eraser'
    const value = erasing ? null : activeColor
    const indices = lineIndices(pattern.width, previous.x, previous.y, point.x, point.y)
    for (const index of indices) {
      if (workingRef.current[index] !== value) workingRef.current[index] = value
    }
    onCellsChange(workingRef.current.slice())
    lastPointRef.current = point
  }

  const endPaint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    paintingRef.current = false
    workingRef.current = null
    lastPointRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <div ref={viewportRef} className="editor-viewport">
      <div className="editor-canvas-wrap">
        <canvas
          ref={canvasRef}
          className={`bead-canvas bead-canvas--${tool} bead-canvas--${view}`}
          style={{ width: cssWidth, height: cssHeight }}
          role="application"
          aria-label="拼豆图纸编辑画布"
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endPaint}
          onPointerCancel={endPaint}
          onPointerLeave={() => {
            if (!paintingRef.current) emitHover(null)
          }}
          onContextMenu={(event) => event.preventDefault()}
        />
      </div>
    </div>
  )
}
