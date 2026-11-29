import { useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import type { BeadPalette } from '../data/palettes'
import { Modal } from './Modal'

interface ColorPickerModalProps {
  open: boolean
  palette: BeadPalette
  selected: string
  onSelect: (code: string) => void
  onClose: () => void
}

export function ColorPickerModal({ open, palette, selected, onSelect, onClose }: ColorPickerModalProps) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return palette.colors
    return palette.colors.filter(
      (color) =>
        color.code.toLowerCase().includes(term) ||
        color.name.toLowerCase().includes(term) ||
        color.hex.toLowerCase().includes(term),
    )
  }, [palette, query])
  const current = palette.colors.find((color) => color.code === selected)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="挑一颗豆子"
      subtitle={`${palette.name} · ${palette.colors.length} 色。点一下就能换色。`}
      size="large"
    >
      <div className="color-search">
        <Search size={17} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索色号或颜色名，例如 H05 / red"
          aria-label="搜索颜色"
          autoFocus
        />
        {current && (
          <span className="color-search__current">
            <i style={{ background: current.hex }} />
            {current.code}
          </span>
        )}
      </div>
      <div className="color-grid">
        {filtered.map((color) => (
          <button
            key={color.code}
            className={`color-cell${selected === color.code ? ' is-selected' : ''}`}
            onClick={() => onSelect(color.code)}
            title={`${color.code} · ${color.name}`}
            aria-label={`选择 ${color.code} ${color.name}`}
          >
            <span className="color-cell__swatch" style={{ background: color.hex }}>
              {selected === color.code && <Check size={15} />}
            </span>
            <span className="color-cell__code">{color.code}</span>
            <span className="color-cell__name">{color.name}</span>
          </button>
        ))}
      </div>
      {filtered.length === 0 && <p className="empty-note">没有找到这个颜色，换个关键词试试。</p>}
    </Modal>
  )
}
