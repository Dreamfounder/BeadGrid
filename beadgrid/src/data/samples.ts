import { getPalette } from './palettes'
import type { Cell, Pattern } from '../types'
import { hexToRgb } from '../lib/color'
import { createMatcher } from '../lib/pattern'

export interface SampleDefinition {
  id: string
  title: string
  caption: string
  badge: string
  accent: string
  rows: string[]
  legend: Record<string, string>
}

export const SAMPLES: SampleDefinition[] = [
  {
    id: 'cat',
    title: '橘子猫',
    caption: '一只在晒太阳的橘猫',
    badge: '人气款',
    accent: '#F2A04B',
    rows: [
      '................',
      '..O..........O..',
      '..OO........OO..',
      '..OOO......OOO..',
      '..OOOOOOOOOOOO..',
      '.OOOOOOOOOOOOOO.',
      '.OOOOOOOOOOOOOO.',
      '.OOKKOOOOOOKKOO.',
      '.OOOOOOOOOOOOOO.',
      '.OOOOOWWWWOOOOO.',
      '.OOOOWWKKWWOOOO.',
      '.OOOOOWWWWOOOOO.',
      '..OOOOOOOOOOOO..',
      '...OOOOOOOOOO...',
      '....OO.OO.OO....',
      '................',
    ],
    legend: { O: '#F2A04B', W: '#FFF4E2', K: '#3A2A24' },
  },
  {
    id: 'strawberry',
    title: '奶油草莓',
    caption: '春天第一颗草莓',
    badge: '新手友好',
    accent: '#E8494F',
    rows: [
      '................',
      '.......G........',
      '..G...GGG...G...',
      '...GGGGGGGGGG...',
      '..GGGGGGGGGGGG..',
      '....RRRRRRRR....',
      '...RRRRRRRRRR...',
      '..RRRYRRRRYRRR..',
      '..RRRRRRRRRRRR..',
      '..RYRRRRRRRRYR..',
      '..RRRRRRRRRRRR..',
      '...RRRYRRYRRR...',
      '....RRRRRRRR....',
      '.....RRRRRR.....',
      '......RRRR......',
      '.......RR.......',
    ],
    legend: { R: '#E8494F', G: '#4FAE6B', Y: '#FFD35C' },
  },
  {
    id: 'tulip',
    title: '粉色郁金香',
    caption: '桌面上的小小春天',
    badge: '温柔系',
    accent: '#EF8FB4',
    rows: [
      '................',
      '.......PP.......',
      '......PPPP......',
      '...P..PPPP..P...',
      '..PPP.PPPP.PPP..',
      '..PPPPPPPPPPPP..',
      '...PPPPPPPPPP...',
      '....PPPPPPPP....',
      '.....PPPPPP.....',
      '......PPPP......',
      '.......GG.......',
      '.......GG.......',
      '.......GG.......',
      '....GG.GG.GG....',
      '...GGGGGGGGGG...',
      '................',
    ],
    legend: { G: '#5FAE73', P: '#EF8FB4' },
  },
  {
    id: 'mushroom',
    title: '森林蘑菇',
    caption: '童话里的小红帽',
    badge: '氛围感',
    accent: '#E45B4F',
    rows: [
      '................',
      '......RRRR......',
      '....RRRRRRRR....',
      '...RRWWRRWWRR...',
      '..RRRRRRRRRRRR..',
      '.RRRWWRRRRWWRRR.',
      '.RRRRRRRRRRRRRR.',
      '..RRRRRRRRRRRR..',
      '...RRRRRRRRRR...',
      '.....WWWWWW.....',
      '.....WWWWWW.....',
      '.....WWWWWW.....',
      '.....WWWWWW.....',
      '.....WWWWWW.....',
      '......WWWW......',
      '................',
    ],
    legend: { R: '#E45B4F', W: '#F7E8D2' },
  },
]

const cache = new Map<string, Pattern>()

export function getSamplePattern(id: string, paletteId = 'hama'): Pattern {
  const key = `${id}:${paletteId}`
  const cached = cache.get(key)
  if (cached) return cached

  const sample = SAMPLES.find((item) => item.id === id) ?? SAMPLES[0]
  const palette = getPalette(paletteId)
  const matcher = createMatcher(palette)
  const width = Math.max(...sample.rows.map((row) => row.length))
  const height = sample.rows.length
  const cells: Cell[] = []

  for (const row of sample.rows) {
    for (let x = 0; x < width; x++) {
      const char = row[x] ?? '.'
      const hex = sample.legend[char]
      cells.push(hex ? matcher.match(hexToRgb(hex)).code : null)
    }
  }

  const pattern: Pattern = {
    width,
    height,
    cells,
    paletteId: palette.id,
  }
  cache.set(key, pattern)
  return pattern
}
