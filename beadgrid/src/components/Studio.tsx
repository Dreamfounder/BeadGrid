import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ArrowLeft,
  Brush,
  Download,
  Eraser,
  FileSpreadsheet,
  FolderOpen,
  Grid3X3,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  Loader2,
  Maximize2,
  PaintBucket,
  Pipette,
  Printer,
  Redo2,
  RefreshCw,
  Save,
  Settings2,
  Sparkles,
  Undo2,
  Upload,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { getPalette } from '../data/palettes'
import { SAMPLES, getSamplePattern } from '../data/samples'
import {
  AIError,
  AI_PROMPT_IDEAS,
  STYLE_PROMPTS,
  loadAIConfig,
  saveAIConfig,
  generateAIImage,
  type AIConfig,
} from '../lib/ai'
import { renderThumbnail } from '../lib/draw'
import {
  exportBeadPNG,
  exportBlueprintPNG,
  exportCSV,
  printPattern,
} from '../lib/export'
import { fileToDataUrl, imageToPattern, loadImage } from '../lib/image'
import {
  countBeads,
  countBoards,
  createColorMap,
  getColorUsage,
  physicalSizeCm,
} from '../lib/pattern'
import {
  deleteProject,
  listProjects,
  makeProjectId,
  saveProject,
} from '../lib/storage'
import {
  DEFAULT_SETTINGS,
  GRID_PRESETS,
  type Cell,
  type ConvertSettings,
  type Pattern,
  type SavedProject,
  type SourceImage,
  type Tool,
  type ViewMode,
} from '../types'
import { AISettingsModal } from './AISettingsModal'
import { BeadEditor } from './BeadEditor'
import { ColorPickerModal } from './ColorPickerModal'
import { Logo } from './Logo'
import { ProjectsModal } from './ProjectsModal'
import { Toast, type ToastMessage } from './Toast'

export interface StudioRequest {
  type: 'sample' | 'mode'
  id?: string
  mode?: 'upload' | 'ai'
  nonce: number
}

interface StudioProps {
  active: boolean
  request: StudioRequest | null
  onHome: () => void
}

const TOOLS: Array<{ id: Tool; label: string; shortcut: string; icon: typeof Brush }> = [
  { id: 'brush', label: '画笔', shortcut: 'B', icon: Brush },
  { id: 'eraser', label: '橡皮', shortcut: 'E', icon: Eraser },
  { id: 'fill', label: '油漆桶', shortcut: 'G', icon: PaintBucket },
  { id: 'picker', label: '取色器', shortcut: 'I', icon: Pipette },
]

const settingsKey = (settings: ConvertSettings) => JSON.stringify(settings)

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : '出了一点小问题，请重试。'
}

function titleFromPrompt(prompt: string): string {
  const clean = prompt.replace(/[，。,.、].*$/, '').trim()
  return (clean || 'AI 拼豆图纸').slice(0, 16)
}

function titleFromFile(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').trim()
  if (!base || /^(img|image|photo|dsc|screenshot)[-_ ]?\d*$/i.test(base)) return '我的拼豆图纸'
  return base.slice(0, 22)
}

export function Studio({ active, request, onHome }: StudioProps) {
  const [tab, setTab] = useState<'upload' | 'ai'>('upload')
  const [source, setSource] = useState<SourceImage | null>(null)
  const [pattern, setPattern] = useState<Pattern | null>(null)
  const [projectName, setProjectName] = useState('未命名图纸')
  const [settings, setSettings] = useState<ConvertSettings>(DEFAULT_SETTINGS)
  const [lastApplied, setLastApplied] = useState(settingsKey(DEFAULT_SETTINGS))
  const [tool, setTool] = useState<Tool>('brush')
  const [activeColor, setActiveColor] = useState('A1')
  const [view, setView] = useState<ViewMode>('beads')
  const [zoom, setZoom] = useState(1)
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null)
  const [isConverting, setIsConverting] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [isDirty, setIsDirty] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [projects, setProjects] = useState<SavedProject[]>([])
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [colorPickerOpen, setColorPickerOpen] = useState(false)
  const [projectsOpen, setProjectsOpen] = useState(false)
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false)
  const [aiConfig, setAiConfig] = useState<AIConfig>(loadAIConfig)
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiStyle, setAiStyle] = useState('pixel')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const [freeCooldownUntil, setFreeCooldownUntil] = useState(0)
  const [clock, setClock] = useState(Date.now())
  const [, setHistoryVersion] = useState(0)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const pastRef = useRef<Pattern[]>([])
  const futureRef = useRef<Pattern[]>([])
  const conversionRef = useRef(0)
  const lastRequestNonce = useRef(-1)

  const activePalette = useMemo(
    () => getPalette(pattern?.paletteId ?? settings.paletteId),
    [pattern?.paletteId, settings.paletteId],
  )
  const settingsPalette = useMemo(() => getPalette(settings.paletteId), [settings.paletteId])
  const usage = useMemo(
    () => (pattern ? getColorUsage(pattern, activePalette) : []),
    [activePalette, pattern],
  )
  const beads = useMemo(() => countBeads(pattern), [pattern])
  const activeBeadColor = activePalette.colors.find((color) => color.code === activeColor)
  const dimensions = pattern ? physicalSizeCm(pattern) : { width: 0, height: 0 }
  const canUndo = pastRef.current.length > 0
  const canRedo = futureRef.current.length > 0
  const settingsDirty = Boolean(source) && settingsKey(settings) !== lastApplied
  const isBusy = isConverting || aiBusy
  const freeCooldown = Math.max(0, Math.ceil((freeCooldownUntil - clock) / 1000))

  const showToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({ id: Date.now(), message, tone })
  }, [])

  const bumpHistory = () => setHistoryVersion((value) => value + 1)

  const resetHistory = () => {
    pastRef.current = []
    futureRef.current = []
    bumpHistory()
  }

  const applyNewPattern = useCallback((next: Pattern, name?: string) => {
    setPattern(next)
    resetHistory()
    setZoom(1)
    setIsDirty(true)
    const palette = getPalette(next.paletteId)
    const nextUsage = getColorUsage(next, palette)
    setActiveColor((previous) =>
      nextUsage.some((item) => item.color.code === previous)
        ? previous
        : nextUsage[0]?.color.code ?? palette.colors[0].code,
    )
    if (name) setProjectName(name)
  }, [])

  const convertSource = useCallback(
    async (nextSource: SourceImage, nextSettings: ConvertSettings, name: string, notify = false) => {
      const token = ++conversionRef.current
      setIsConverting(true)
      try {
        const image = await loadImage(nextSource.dataUrl)
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => window.setTimeout(resolve, 20))
        })
        const next = imageToPattern(image, nextSettings)
        if (token !== conversionRef.current) return
        setSettings(nextSettings)
        setLastApplied(settingsKey(nextSettings))
        applyNewPattern(next, name)
        if (notify) showToast('已按新设置重新生成图纸。', 'success')
      } catch (error) {
        if (token === conversionRef.current) showToast(errorText(error), 'error')
      } finally {
        if (token === conversionRef.current) setIsConverting(false)
      }
    },
    [applyNewPattern, showToast],
  )

  const loadSample = (id: string) => {
    const sample = SAMPLES.find((item) => item.id === id) ?? SAMPLES[0]
    const nextSettings: ConvertSettings = {
      ...settings,
      gridSize: 16,
      paletteId: 'hama',
    }
    const next = getSamplePattern(sample.id, 'hama')
    setTab('upload')
    setSource(null)
    setSettings(nextSettings)
    setLastApplied(settingsKey(nextSettings))
    setSavedId(null)
    applyNewPattern(next, sample.title)
    showToast(`已打开示例图纸「${sample.title}」。`, 'success')
  }

  useEffect(() => {
    if (!request || request.nonce === lastRequestNonce.current) return
    lastRequestNonce.current = request.nonce
    if (request.type === 'sample' && request.id) {
      loadSample(request.id)
    } else if (request.type === 'mode' && request.mode) {
      setTab(request.mode)
    }
  }, [request])

  useEffect(() => {
    setProjects(listProjects())
  }, [])

  useEffect(() => {
    if (!freeCooldownUntil) return
    const tick = () => {
      const now = Date.now()
      setClock(now)
      if (now >= freeCooldownUntil) setFreeCooldownUntil(0)
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [freeCooldownUntil])

  const handleFiles = async (files: File[] | FileList) => {
    const file = [...files].find((item) => item.type.startsWith('image/'))
    if (!file) {
      showToast('请选择 JPG、PNG 或 WebP 图片。', 'error')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast('图片超过 20MB，请先压缩一下。', 'error')
      return
    }
    try {
      const dataUrl = await fileToDataUrl(file)
      const nextSource: SourceImage = { dataUrl, name: file.name, kind: 'upload' }
      const title = titleFromFile(file.name)
      setSource(nextSource)
      setTab('upload')
      setSavedId(null)
      setProjectName(title)
      await convertSource(nextSource, settings, title)
    } catch (error) {
      showToast(errorText(error), 'error')
    }
  }

  useEffect(() => {
    if (!active) return
    const handlePaste = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files ?? [])].filter((file) =>
        file.type.startsWith('image/'),
      )
      if (files.length) {
        event.preventDefault()
        void handleFiles(files)
      }
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  })

  const handleApplySettings = async () => {
    if (!source) {
      showToast('先上传一张图片，或让 AI 生成一张，才能转换。', 'error')
      return
    }
    await convertSource(source, settings, projectName, true)
  }

  const handleGenerateAI = async () => {
    if (!aiPrompt.trim()) {
      showToast('先描述一下你想生成的画面吧。', 'error')
      return
    }
    if (aiConfig.mode === 'free' && freeCooldown > 0) {
      showToast(`免费额度冷却中，还需要等待约 ${freeCooldown} 秒。`, 'info')
      return
    }
    setAiError('')
    setAiBusy(true)
    try {
      const result = await generateAIImage(aiPrompt.trim(), aiStyle, aiConfig)
      if (aiConfig.mode === 'free') {
        setFreeCooldownUntil(Date.now() + 45_000)
        setClock(Date.now())
      }
      const nextSource: SourceImage = {
        dataUrl: result.dataUrl,
        name: titleFromPrompt(aiPrompt),
        kind: 'ai',
        prompt: aiPrompt.trim(),
      }
      const title = titleFromPrompt(aiPrompt)
      setSource(nextSource)
      setSavedId(null)
      setProjectName(title)
      setTab('ai')
      await convertSource(nextSource, settings, title)
      showToast(`AI 画好啦，已自动配成 ${settings.maxColors} 色以内的图纸。`, 'success')
    } catch (error) {
      const message = errorText(error)
      if (aiConfig.mode === 'free' && error instanceof AIError) {
        setFreeCooldownUntil(Date.now() + (error.retryAfter ?? 45) * 1000)
        setClock(Date.now())
      }
      setAiError(message)
      showToast(message, 'error')
    } finally {
      setAiBusy(false)
    }
  }

  const handleAIExample = async () => {
    try {
      const response = await fetch(new URL('examples/example-cat.png', window.location.href).href)
      if (!response.ok) throw new Error('示例图加载失败，请检查网络。')
      const blob = await response.blob()
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('读取示例图失败。'))
        reader.readAsDataURL(blob)
      })
      const nextSource: SourceImage = {
        dataUrl,
        name: '像素猫示例',
        kind: 'upload',
      }
      setAiError('')
      setSource(nextSource)
      setSavedId(null)
      setProjectName('像素猫示例')
      setTab('ai')
      await convertSource(nextSource, settings, '像素猫示例')
      showToast('已加载示例图，并自动转成图纸。', 'success')
    } catch (error) {
      showToast(errorText(error), 'error')
    }
  }

  const recordHistory = () => {
    if (!pattern) return
    pastRef.current = [...pastRef.current.slice(-49), pattern]
    futureRef.current = []
    bumpHistory()
  }

  const handleCellsChange = (cells: Cell[]) => {
    setPattern((current) => (current ? { ...current, cells } : current))
    setIsDirty(true)
  }

  const undo = () => {
    const previous = pastRef.current.pop()
    if (!previous) return
    setPattern((current) => {
      if (current) futureRef.current.push(current)
      return previous
    })
    bumpHistory()
  }

  const redo = () => {
    const next = futureRef.current.pop()
    if (!next) return
    setPattern((current) => {
      if (current) pastRef.current.push(current)
      return next
    })
    bumpHistory()
  }

  const handlePickColor = (code: string) => {
    setActiveColor(code)
    setTool('brush')
  }

  const handleSave = () => {
    if (!pattern) {
      showToast('还没有图纸可以保存。', 'error')
      return
    }
    try {
      const id = savedId ?? makeProjectId()
      const existing = projects.find((item) => item.id === id)
      const next: SavedProject = {
        id,
        name: projectName.trim() || '未命名图纸',
        width: pattern.width,
        height: pattern.height,
        cells: pattern.cells,
        paletteId: pattern.paletteId,
        thumbnail: renderThumbnail(pattern, createColorMap(activePalette), 300),
        createdAt: existing?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
      }
      setProjects(saveProject(next))
      setSavedId(id)
      setIsDirty(false)
      showToast('已保存到「我的作品」，存在这台设备里。', 'success')
    } catch {
      showToast('保存失败，可能是浏览器存储空间不足。', 'error')
    }
  }

  const handleLoadProject = (project: SavedProject) => {
    const nextSettings: ConvertSettings = {
      ...settings,
      gridSize: project.width,
      paletteId: project.paletteId,
    }
    setPattern(project)
    resetHistory()
    setSource(null)
    setProjectName(project.name)
    setSettings(nextSettings)
    setLastApplied(settingsKey(nextSettings))
    setSavedId(project.id)
    setIsDirty(false)
    setZoom(1)
    const nextPalette = getPalette(project.paletteId)
    const nextUsage = getColorUsage(project, nextPalette)
    setActiveColor(nextUsage[0]?.color.code ?? nextPalette.colors[0].code)
    setProjectsOpen(false)
    showToast(`已打开「${project.name}」。`, 'success')
  }

  const handleDeleteProject = (id: string) => {
    setProjects(deleteProject(id))
    if (savedId === id) setSavedId(null)
    showToast('作品已删除。', 'info')
  }

  const handleConfigSave = (next: AIConfig) => {
    setAiConfig(next)
    saveAIConfig(next)
    setAiSettingsOpen(false)
    showToast('AI 设置已保存。', 'success')
  }

  const exportMeta = pattern
    ? { pattern, palette: activePalette, name: projectName, usage }
    : null

  useEffect(() => {
    if (!active) return
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const editable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        handleSave()
        return
      }
      if (editable) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault()
        redo()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'b') setTool('brush')
      if (key === 'e') setTool('eraser')
      if (key === 'g') setTool('fill')
      if (key === 'i') setTool('picker')
      if (key === '+' || key === '=') setZoom((value) => Math.min(4, value + 0.25))
      if (key === '-') setZoom((value) => Math.max(0.5, value - 0.25))
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  const openFilePicker = () => fileInputRef.current?.click()
  const activeToolLabel = TOOLS.find((item) => item.id === tool)?.label ?? '画笔'
  const viewLabel = view === 'beads' ? '豆豆预览' : '方格色号'
  const aiProviderLabel =
    aiConfig.mode === 'free' ? 'Pollinations · FLUX（免 Key）' : aiConfig.model || '自定义模型'
  const freeCooldownActive = aiConfig.mode === 'free' && freeCooldown > 0

  return (
    <div className="studio">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        hidden
        onChange={(event) => {
          const files = event.target.files
          if (files?.length) void handleFiles(files)
          event.target.value = ''
        }}
      />

      <header className="studio-header">
        <div className="studio-header__left">
          <button className="icon-button icon-button--soft" onClick={onHome} aria-label="返回首页">
            <ArrowLeft size={18} />
          </button>
          <Logo compact />
          <span className="header-divider" />
          <div className="project-title-wrap">
            <input
              className="project-title"
              value={projectName}
              onChange={(event) => {
                setProjectName(event.target.value)
                setIsDirty(true)
              }}
              onBlur={() => {
                if (!projectName.trim()) setProjectName('未命名图纸')
              }}
              aria-label="图纸名称"
              maxLength={40}
            />
            <span className={`save-state${isDirty ? ' is-dirty' : ''}`}>
              {isDirty ? '未保存' : savedId ? '已保存' : ' '}
            </span>
          </div>
        </div>
        <div className="studio-header__actions">
          <button
            className="button button--ghost button--small studio-action"
            onClick={() => {
              setProjects(listProjects())
              setProjectsOpen(true)
            }}
          >
            <FolderOpen size={16} />
            <span>我的作品</span>
          </button>
          <button className="button button--ink button--small" onClick={handleSave}>
            <Save size={16} />
            <span>保存</span>
          </button>
          <button className="button button--ghost button--small studio-home" onClick={onHome}>
            返回首页
          </button>
        </div>
      </header>

      <div className="studio-body">
        <aside className="studio-side">
          <div className="source-tabs" role="tablist" aria-label="图纸来源">
            <button
              role="tab"
              aria-selected={tab === 'upload'}
              className={tab === 'upload' ? 'is-active' : ''}
              onClick={() => setTab('upload')}
            >
              <ImagePlus size={16} />
              上传图片
            </button>
            <button
              role="tab"
              aria-selected={tab === 'ai'}
              className={tab === 'ai' ? 'is-active' : ''}
              onClick={() => setTab('ai')}
            >
              <Sparkles size={16} />
              AI 生成
            </button>
          </div>

          <div className="side-scroll">
            {tab === 'upload' ? (
              <section className="side-section">
                <div
                  className={`upload-zone${isDragging ? ' is-dragging' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={openFilePicker}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') openFilePicker()
                  }}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setIsDragging(true)
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault()
                    setIsDragging(false)
                    if (event.dataTransfer.files.length) void handleFiles(event.dataTransfer.files)
                  }}
                >
                  <span className="upload-zone__icon"><Upload size={22} /></span>
                  <strong>拖入图片，或点击上传</strong>
                  <span>JPG / PNG / WebP · 最大 20MB</span>
                  <small>也可以直接 Ctrl+V 粘贴截图</small>
                </div>
                {source && (
                  <div className="source-preview">
                    <img src={source.dataUrl} alt="当前图片" />
                    <div className="source-preview__info">
                      <span className="mini-pill">
                        {source.kind === 'ai' ? 'AI 生成' : '已上传'}
                      </span>
                      <strong>{source.name}</strong>
                      <button className="text-button" onClick={openFilePicker}>换一张图</button>
                    </div>
                  </div>
                )}
                <p className="side-note">
                  上传后会立刻按当前设置生成一版图纸。图片只在本机处理，不会上传。
                </p>
              </section>
            ) : (
              <section className="side-section ai-panel">
                <label className="field">
                  <span>描述你想要的画面</span>
                  <textarea
                    value={aiPrompt}
                    onChange={(event) => setAiPrompt(event.target.value)}
                    rows={4}
                    placeholder="例如：一只戴草莓帽的橘猫，正面坐姿，白色背景"
                    maxLength={220}
                  />
                  <small>{aiPrompt.length}/220 · 越具体越好，AI 不擅长画文字。</small>
                </label>
                <div className="prompt-ideas">
                  {AI_PROMPT_IDEAS.slice(0, 4).map((idea) => (
                    <button key={idea} onClick={() => setAiPrompt(idea)}>{idea}</button>
                  ))}
                </div>

                <div className="field">
                  <span>画面风格</span>
                  <div className="style-chips">
                    {Object.entries(STYLE_PROMPTS).map(([key, style]) => (
                      <button
                        key={key}
                        className={aiStyle === key ? 'is-active' : ''}
                        onClick={() => setAiStyle(key)}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  className="button button--coral button--wide"
                  onClick={handleGenerateAI}
                  disabled={aiBusy || isConverting || freeCooldownActive}
                >
                  {aiBusy ? <Loader2 size={17} className="spin" /> : <Wand2 size={17} />}
                  {aiBusy
                    ? 'AI 正在画画…'
                    : freeCooldownActive
                      ? `免费额度冷却 ${freeCooldown}s`
                      : source?.kind === 'ai'
                        ? '再生成一张'
                        : 'AI 生成图纸'}
                </button>
                <button className="provider-row" onClick={() => setAiSettingsOpen(true)}>
                  <span className={`status-dot${aiConfig.mode === 'free' ? '' : ' status-dot--blue'}`} />
                  <span>{aiProviderLabel}</span>
                  <Settings2 size={14} />
                </button>
                {aiConfig.mode === 'free' && (
                  <p className="free-quota-note">公共体验每 45 秒可生成 1 张。需要连续生成时，建议配置自己的 API。</p>
                )}
                <button className="ai-example-link" onClick={() => void handleAIExample()}>
                  <ImageIcon size={13} />
                  没有 API？先用示例图体验
                </button>

                {aiError && (
                  <div className="inline-error">
                    <strong>生成失败</strong>
                    <p>{aiError}</p>
                  </div>
                )}

                {source?.kind === 'ai' && (
                  <div className="ai-result">
                    <img src={source.dataUrl} alt="AI 生成的原图" />
                    <div>
                      <span className="mini-pill">AI 原图</span>
                      <p>{source.prompt}</p>
                      <button
                        className="text-button"
                        onClick={() => void convertSource(source, settings, projectName, true)}
                      >
                        用当前设置重新转成图纸
                      </button>
                    </div>
                  </div>
                )}

                <p className="side-note">
                  生成的是普通插画，豆格会再把它降采样成 {settings.gridSize} × {settings.gridSize}{' '}
                  的拼豆网格。细节太复杂时，建议调低用色数。
                </p>
              </section>
            )}

            <section className="side-section settings-section">
              <div className="side-section__head">
                <span><Settings2 size={15} /> 图纸设置</span>
                <em className={settingsDirty ? 'is-dirty' : ''}>
                  {settingsDirty ? '有未应用的调整' : '自动记忆'}
                </em>
              </div>

              <div className="field">
                <span>网格尺寸 <small>每边格数</small></span>
                <div className="size-options">
                  {GRID_PRESETS.map((size) => (
                    <button
                      key={size}
                      className={settings.gridSize === size ? 'is-active' : ''}
                      onClick={() => setSettings({ ...settings, gridSize: size })}
                    >
                      {size}
                      <small>{size === 29 ? '小板' : size === 32 ? '参考' : size === 48 ? '推荐' : size === 64 ? '精细' : '海报'}</small>
                    </button>
                  ))}
                </div>
                {!(GRID_PRESETS as readonly number[]).includes(settings.gridSize) && (
                  <small className="size-custom-note">
                    当前图纸为 {settings.gridSize} × {settings.gridSize} 格（来自示例或已保存作品）。
                  </small>
                )}
                <small className="size-hint">照片或细节多的图建议 64 / 96 格；简单图案用 29 / 32 格。</small>
              </div>

              <label className="field">
                <span>品牌色卡</span>
                <div className="select-wrap">
                  <select
                    value={settings.paletteId}
                    onChange={(event) => {
                      const paletteId = event.target.value
                      setSettings({
                        ...settings,
                        paletteId,
                        maxColors: Math.min(settings.maxColors, getPalette(paletteId).colors.length),
                      })
                    }}
                  >
                    {['hama', 'perler', 'mard'].map((id) => {
                      const item = getPalette(id)
                      return (
                        <option key={id} value={id}>
                          {item.name} · {item.colors.length} 色 · {item.size}
                        </option>
                      )
                    })}
                  </select>
                </div>
                <small>{settingsPalette.description}</small>
              </label>

              <label className="field field--range">
                <span>
                  最多用色
                  <strong>{settings.maxColors} 色</strong>
                </span>
                <input
                  type="range"
                  min={4}
                  max={Math.min(40, settingsPalette.colors.length)}
                  step={1}
                  value={settings.maxColors}
                  onChange={(event) => setSettings({ ...settings, maxColors: Number(event.target.value) })}
                />
                <small>颜色越少越好买豆，新手建议 10–18 色。</small>
              </label>

              <div className="toggle-row">
                <div>
                  <span>去除白色背景</span>
                  <small>自动去掉连通的白底，保留白色主体</small>
                </div>
                <button
                  className={`toggle${settings.removeBackground ? ' is-on' : ''}`}
                  role="switch"
                  aria-checked={settings.removeBackground}
                  aria-label="去除白色背景"
                  onClick={() => setSettings({ ...settings, removeBackground: !settings.removeBackground })}
                >
                  <span />
                </button>
              </div>

              <div className="toggle-row">
                <div>
                  <span>主体描边</span>
                  <small>可选：沿去背后的外轮廓加一圈深色豆</small>
                </div>
                <button
                  className={`toggle${settings.outline ? ' is-on' : ''}`}
                  role="switch"
                  aria-checked={settings.outline}
                  aria-label="主体描边"
                  onClick={() => setSettings({ ...settings, outline: !settings.outline })}
                >
                  <span />
                </button>
              </div>

              <div className="field">
                <span>画面填充</span>
                <div className="segmented segmented--small">
                  <button
                    className={settings.fit === 'cover' ? 'is-active' : ''}
                    onClick={() => setSettings({ ...settings, fit: 'cover' })}
                  >
                    填满画布
                  </button>
                  <button
                    className={settings.fit === 'contain' ? 'is-active' : ''}
                    onClick={() => setSettings({ ...settings, fit: 'contain' })}
                  >
                    完整显示
                  </button>
                </div>
              </div>

              <details className="advanced-settings">
                <summary>色彩微调 <span>亮度 / 对比度 / 饱和度</span></summary>
                {(
                  [
                    ['brightness', '亮度', -40, 40],
                    ['contrast', '对比度', -40, 40],
                    ['saturation', '饱和度', -50, 50],
                  ] as const
                ).map(([key, label, min, max]) => (
                  <label className="field field--range" key={key}>
                    <span>{label}<strong>{settings[key] > 0 ? '+' : ''}{settings[key]}</strong></span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={1}
                      value={settings[key]}
                      onChange={(event) => setSettings({ ...settings, [key]: Number(event.target.value) })}
                    />
                  </label>
                ))}
              </details>
            </section>
          </div>

          <div className="apply-bar">
            <button
              className={`button button--ink button--wide${settingsDirty ? ' has-dot' : ''}`}
              onClick={() => void handleApplySettings()}
              disabled={!source || isBusy}
            >
              {isConverting ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
              {source ? '应用设置并重新生成' : '上传图片后可生成'}
            </button>
            <p>
              {source
                ? settingsDirty
                  ? '设置已修改，点击上面的按钮才会更新图纸。'
                  : '调整设置不会自动覆盖当前图纸。'
                : pattern
                  ? '当前是示例图纸，上传图片即可套用设置。'
                  : 'AI 生成和上传图片都会自动应用当前设置。'}
            </p>
          </div>
        </aside>

        <main className="editor-main">
          <div className="editor-toolbar">
            <div className="tool-group" aria-label="编辑工具">
              {TOOLS.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    className={`tool-button${tool === item.id ? ' is-active' : ''}`}
                    onClick={() => setTool(item.id)}
                    title={`${item.label} (${item.shortcut})`}
                    aria-label={item.label}
                    aria-pressed={tool === item.id}
                  >
                    <Icon size={17} />
                  </button>
                )
              })}
            </div>
            <div className="tool-divider" />
            <div className="tool-group">
              <button
                className="tool-button"
                onClick={undo}
                disabled={!canUndo}
                title="撤销 (Ctrl+Z)"
                aria-label="撤销"
              >
                <Undo2 size={17} />
              </button>
              <button
                className="tool-button"
                onClick={redo}
                disabled={!canRedo}
                title="重做 (Ctrl+Shift+Z)"
                aria-label="重做"
              >
                <Redo2 size={17} />
              </button>
            </div>
            <div className="toolbar-spacer" />
            <div className="segmented view-switch" aria-label="视图模式">
              <button
                className={view === 'beads' ? 'is-active' : ''}
                onClick={() => setView('beads')}
                title="豆豆预览"
              >
                <Layers size={15} />
                豆豆
              </button>
              <button
                className={view === 'blueprint' ? 'is-active' : ''}
                onClick={() => setView('blueprint')}
                title="方格图纸：坐标 + 每格色号"
              >
                <Grid3X3 size={15} />
                方格
              </button>
            </div>
            <div className="tool-divider" />
            <div className="zoom-group">
              <button
                className="tool-button"
                onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))}
                aria-label="缩小"
                title="缩小"
              >
                <ZoomOut size={16} />
              </button>
              <span className="zoom-label">{Math.round(zoom * 100)}%</span>
              <button
                className="tool-button"
                onClick={() => setZoom((value) => Math.min(4, value + 0.25))}
                aria-label="放大"
                title="放大"
              >
                <ZoomIn size={16} />
              </button>
              <button
                className="tool-button"
                onClick={() => setZoom(1)}
                aria-label="适应画布"
                title="适应画布"
              >
                <Maximize2 size={16} />
              </button>
            </div>
          </div>

          <div className="editor-stage">
            {pattern ? (
              <BeadEditor
                pattern={pattern}
                palette={activePalette}
                view={view}
                zoom={zoom}
                tool={tool}
                activeColor={activeColor}
                onStrokeStart={recordHistory}
                onCellsChange={handleCellsChange}
                onPickColor={handlePickColor}
                onHover={setHover}
              />
            ) : (
              <div className="empty-canvas">
                <div className="empty-canvas__beads" aria-hidden="true">
                  {['#FF6B57', '#FFC94A', '#6FC7A0', '#5A9BE6', '#F5B6CD'].map((color, index) => (
                    <span key={color} style={{ background: color, '--i': index } as React.CSSProperties} />
                  ))}
                </div>
                <span className="section-kicker">LET'S MAKE SOMETHING</span>
                <h2>从一张图，开始你的第一张拼豆图纸</h2>
                <p>上传照片会自动配豆色；也可以让 AI 从一句话开始画。</p>
                <div className="empty-canvas__actions">
                  <button className="button button--coral" onClick={openFilePicker}>
                    <ImagePlus size={17} />
                    上传图片
                  </button>
                  <button
                    className="button button--paper"
                    onClick={() => {
                      setTab('ai')
                      window.setTimeout(
                        () => document.querySelector<HTMLTextAreaElement>('.ai-panel textarea')?.focus(),
                        60,
                      )
                    }}
                  >
                    <Sparkles size={17} />
                    用 AI 生成
                  </button>
                </div>
              </div>
            )}

            {isBusy && (
              <div className="canvas-loading">
                <div className="loader-beads" aria-hidden="true">
                  {['#FF6B57', '#FFC94A', '#6FC7A0', '#5A9BE6'].map((color, index) => (
                    <span key={color} style={{ background: color, '--i': index } as React.CSSProperties} />
                  ))}
                </div>
                <strong>{aiBusy ? 'AI 正在画画…' : '正在把图片配成豆色…'}</strong>
                <span>{aiBusy ? '通常需要 10–40 秒，请先别走开。' : '匹配真实色卡中，马上就好。'}</span>
              </div>
            )}

            {pattern && (
              <div className="editor-status">
                <button className="current-color" onClick={() => setColorPickerOpen(true)}>
                  <i style={{ background: activeBeadColor?.hex ?? '#fff' }} />
                  <span>
                    <strong>{activeColor}</strong>
                    <em>{activeBeadColor?.name ?? '选择颜色'}</em>
                  </span>
                  <span className="current-color__action">换色</span>
                </button>
                <span className="status-hint">
                  {hover
                    ? `第 ${hover.y + 1} 行，第 ${hover.x + 1} 列`
                    : view === 'blueprint'
                      ? '方格图纸 · 放大后可看清逐格色号'
                      : `${activeToolLabel} · 拖动涂色 · 右键擦除 · Alt 取色`}
                </span>
                <span className="status-view">{viewLabel}</span>
              </div>
            )}
          </div>
        </main>

        <aside className="studio-inspector">
          <div className="inspector-head">
            <div>
              <span className="section-kicker">PATTERN INFO</span>
              <h2>图纸信息</h2>
            </div>
            {pattern && <span className="mini-pill">{activePalette.name}</span>}
          </div>

          <div className="stat-grid">
            <div className="stat-card">
              <span>成品尺寸</span>
              <strong>{pattern ? `${pattern.width} × ${pattern.height}` : '—'}</strong>
              <small>{pattern ? `约 ${dimensions.width} × ${dimensions.height} cm` : '格'}</small>
            </div>
            <div className="stat-card">
              <span>总豆数</span>
              <strong>{pattern ? beads.toLocaleString('zh-CN') : '—'}</strong>
              <small>颗 5mm 豆</small>
            </div>
            <div className="stat-card">
              <span>用色数量</span>
              <strong>{pattern ? usage.length : '—'}</strong>
              <small>种颜色</small>
            </div>
            <div className="stat-card">
              <span>拼豆板</span>
              <strong>{pattern ? countBoards(pattern) : '—'}</strong>
              <small>块 29×29 标准板</small>
            </div>
          </div>

          <div className="usage-block">
            <div className="usage-head">
              <span>用色清单</span>
              <em>{usage.length} 色</em>
            </div>
            {usage.length ? (
              <div className="usage-list">
                {usage.map((item) => (
                  <button
                    key={item.color.code}
                    className={`usage-row${activeColor === item.color.code ? ' is-active' : ''}`}
                    onClick={() => {
                      setActiveColor(item.color.code)
                      setTool('brush')
                    }}
                  >
                    <span className="usage-index">{item.index}</span>
                    <i style={{ background: item.color.hex }} />
                    <span className="usage-name">
                      <strong>{item.color.code}</strong>
                      <em>{item.color.name}</em>
                    </span>
                    <span className="usage-count">{item.count}<small>颗</small></span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="empty-note">生成图纸后，这里会自动列出每一颗豆的用量。</p>
            )}
          </div>

          <div className="export-block">
            <div className="usage-head">
              <span>带走这张图纸</span>
            </div>
            <div className="export-grid">
              <button
                className="export-button export-button--primary"
                disabled={!exportMeta}
                onClick={() => exportMeta && exportBlueprintPNG(exportMeta)}
              >
                <Download size={17} />
                <span><strong>图纸 PNG</strong><small>带坐标与色号</small></span>
              </button>
              <button
                className="export-button"
                disabled={!exportMeta}
                onClick={() => exportMeta && exportBeadPNG(exportMeta)}
              >
                <ImageIcon size={17} />
                <span><strong>效果图</strong><small>分享用</small></span>
              </button>
              <button
                className="export-button"
                disabled={!exportMeta}
                onClick={() => exportMeta && printPattern(exportMeta)}
              >
                <Printer size={17} />
                <span><strong>打印 / PDF</strong><small>A4 排版</small></span>
              </button>
              <button
                className="export-button"
                disabled={!exportMeta}
                onClick={() => exportMeta && exportCSV(exportMeta)}
              >
                <FileSpreadsheet size={17} />
                <span><strong>材料清单</strong><small>CSV 表格</small></span>
              </button>
            </div>
            <p className="inspector-note">
              {activePalette.id === 'hama'
                ? '方格内为品牌色号，Hama 省略 H 前缀。'
                : '方格内为品牌色号。'}
              色值为屏幕近似值，购买前请对照实物色卡。
            </p>
          </div>
        </aside>
      </div>

      <ColorPickerModal
        open={colorPickerOpen}
        palette={activePalette}
        selected={activeColor}
        onSelect={(code) => {
          setActiveColor(code)
          setTool('brush')
          setColorPickerOpen(false)
        }}
        onClose={() => setColorPickerOpen(false)}
      />

      <AISettingsModal
        open={aiSettingsOpen}
        config={aiConfig}
        onSave={handleConfigSave}
        onClose={() => setAiSettingsOpen(false)}
      />

      <ProjectsModal
        open={projectsOpen}
        projects={projects}
        onLoad={handleLoadProject}
        onDelete={handleDeleteProject}
        onClose={() => setProjectsOpen(false)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
