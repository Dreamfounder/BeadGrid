import type { BeadColor } from './data/palettes'

/** A cell holds a bead color code, or null for an empty peg. */
export type Cell = string | null

export interface Pattern {
  width: number
  height: number
  cells: Cell[]
  paletteId: string
}

export type FitMode = 'cover' | 'contain'

export interface ConvertSettings {
  gridSize: number
  paletteId: string
  maxColors: number
  removeBackground: boolean
  outline: boolean
  fit: FitMode
  brightness: number
  contrast: number
  saturation: number
}

export type SourceKind = 'upload' | 'ai'

export interface SourceImage {
  dataUrl: string
  name: string
  kind: SourceKind
  prompt?: string
}

export type Tool = 'brush' | 'eraser' | 'fill' | 'picker'

export type ViewMode = 'beads' | 'blueprint'

export interface ColorUsage {
  color: BeadColor
  count: number
  index: number
}

export interface SavedProject {
  id: string
  name: string
  width: number
  height: number
  cells: Cell[]
  paletteId: string
  thumbnail: string
  createdAt: number
  updatedAt: number
}

export const DEFAULT_SETTINGS: ConvertSettings = {
  gridSize: 48,
  paletteId: 'mard',
  maxColors: 18,
  removeBackground: true,
  outline: false,
  fit: 'cover',
  brightness: 0,
  contrast: 0,
  saturation: 8,
}

export const GRID_PRESETS = [29, 32, 48, 64, 96] as const

export const BOARD_SIZE = 29
/** Standard midi beads are 5 mm across. */
export const BEAD_MM = 5
