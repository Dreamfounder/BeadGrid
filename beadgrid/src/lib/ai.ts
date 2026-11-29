export type AIMode = 'free' | 'custom'

export interface AIConfig {
  mode: AIMode
  baseUrl: string
  apiKey: string
  model: string
}

export interface AIProviderPreset {
  id: string
  label: string
  description: string
  baseUrl: string
  model: string
  needsKey: boolean
  badge?: string
}

export const AI_PRESETS: AIProviderPreset[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    description: 'gpt-image-1，图像质量稳定，需要海外网络。',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-image-1',
    needsKey: true,
  },
  {
    id: 'zhipu',
    label: '智谱 BigModel',
    description: 'CogView-3-Flash，国内可直连，有免费额度。',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'cogview-3-flash',
    needsKey: true,
    badge: '国内推荐',
  },
  {
    id: 'siliconflow',
    label: '硅基流动',
    description: 'Kolors 图像模型，OpenAI 兼容接口。',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Kwai-Kolors/Kolors',
    needsKey: true,
  },
  {
    id: 'custom',
    label: '自定义',
    description: '任意 OpenAI 兼容的 /images/generations 接口。',
    baseUrl: '',
    model: '',
    needsKey: false,
  },
]

export const DEFAULT_AI_CONFIG: AIConfig = {
  mode: 'free',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-image-1',
}

const STORAGE_KEY = 'beadgrid.ai-config.v1'

export function loadAIConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_AI_CONFIG
    const parsed = JSON.parse(raw) as Partial<AIConfig>
    return {
      ...DEFAULT_AI_CONFIG,
      ...parsed,
      apiKey: parsed.apiKey ?? '',
    }
  } catch {
    return DEFAULT_AI_CONFIG
  }
}

export function saveAIConfig(config: AIConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
  } catch {
    // Storage may be disabled in private mode. Generation still works.
  }
}

export const STYLE_PROMPTS: Record<string, { label: string; prompt: string }> = {
  pixel: {
    label: '像素游戏',
    prompt: 'pixel art style, flat colors, crisp edges, simple shapes',
  },
  cute: {
    label: '软萌卡通',
    prompt: 'cute kawaii style, soft rounded shapes, pastel flat colors',
  },
  flat: {
    label: '扁平插画',
    prompt: 'flat illustration style, bold shapes, minimal shading',
  },
  doodle: {
    label: '手绘涂鸦',
    prompt: 'hand-drawn doodle style, thick ink outlines, warm colors',
  },
}

export class AIError extends Error {
  retryAfter?: number

  constructor(message: string, retryAfter?: number) {
    super(message)
    this.name = 'AIError'
    this.retryAfter = retryAfter
  }
}

const COMMON_SUFFIX =
  'single centered subject, plain white background, no text, no watermark, no collage, no panels, no frame'

export function buildAIPrompt(input: string, style: string): string {
  const stylePrompt = STYLE_PROMPTS[style]?.prompt ?? STYLE_PROMPTS.pixel.prompt
  return `${input.trim()}, ${stylePrompt}, ${COMMON_SUFFIX}`
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('无法读取生成的图片。'))
    reader.readAsDataURL(blob)
  })
}

function timeoutSignal(ms: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), ms)
  return { signal: controller.signal, clear: () => window.clearTimeout(timer) }
}

async function fetchImageAsDataUrl(url: string, signal: AbortSignal): Promise<string> {
  const response = await fetch(url, { signal, mode: 'cors' })
  if (!response.ok) throw new Error(`图片下载失败（HTTP ${response.status}）。`)
  const blob = await response.blob()
  if (!blob.type.startsWith('image/')) {
    throw new Error('接口没有返回图片，请检查模型名称或接口地址。')
  }
  return blobToDataUrl(blob)
}

async function trimFreeWatermark(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      const crop = Math.round(image.naturalHeight * 0.085)
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = Math.max(1, image.naturalHeight - crop)
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(dataUrl)
        return
      }
      ctx.drawImage(image, 0, 0)
      resolve(canvas.toDataURL('image/jpeg', 0.93))
    }
    image.onerror = () => resolve(dataUrl)
    image.src = dataUrl
  })
}

async function generateFree(prompt: string, signal: AbortSignal): Promise<string> {
  // The classic Pollinations endpoint limits anonymous images to 768px and
  // roughly one request every 45 seconds per IP.
  const params = new URLSearchParams({
    width: '768',
    height: '768',
    model: 'flux',
    nologo: 'true',
    seed: String(Math.floor(Math.random() * 1_000_000)),
  })
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${params.toString()}`
  const response = await fetch(url, { signal, mode: 'cors' })
  if (!response.ok) {
    const retryHeader = Number(response.headers.get('Retry-After'))
    const retryAfter = Number.isFinite(retryHeader) && retryHeader > 0 ? Math.ceil(retryHeader) : undefined
    if (response.status === 402 || response.status === 429) {
      throw new AIError(
        `免费 AI 每 45 秒只能生成一张${retryAfter ? `，还需要等待约 ${retryAfter} 秒` : ''}。也可以配置自己的 API。`,
        retryAfter,
      )
    }
    if (response.status === 503) {
      throw new AIError('免费 AI 服务正在排队，请等几十秒再试，或配置自己的 API。', 30)
    }
    throw new AIError(`免费 AI 服务暂时不可用（HTTP ${response.status}），请稍后再试或配置自定义 API。`)
  }
  const blob = await response.blob()
  if (!blob.type.startsWith('image/')) {
    throw new AIError('免费 AI 服务没有返回图片，请稍后再试。')
  }
  const dataUrl = await blobToDataUrl(blob)
  return trimFreeWatermark(dataUrl)
}

interface ImageResponse {
  data?: Array<{ b64_json?: string; url?: string }>
  images?: Array<{ b64_json?: string; url?: string } | string>
  output?: Array<{ b64_json?: string; url?: string } | string>
}

async function generateCustom(
  prompt: string,
  config: AIConfig,
  signal: AbortSignal,
): Promise<string> {
  const trimmed = config.baseUrl.trim().replace(/\/+$/, '')
  if (!trimmed) throw new Error('请先填写 API 地址。')
  const endpoint = /\/images\/generations$/.test(trimmed)
    ? trimmed
    : `${trimmed}/images/generations`

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model: config.model.trim(),
      prompt,
      n: 1,
      size: '1024x1024',
    }),
  })

  if (!response.ok) {
    let message = ''
    try {
      const payload = await response.json()
      message = payload?.error?.message || payload?.message || ''
    } catch {
      message = await response.text().catch(() => '')
    }
    throw new Error(`AI 接口返回 ${response.status}${message ? `：${message}` : '，请检查配置。'}`)
  }

  const payload = (await response.json()) as ImageResponse
  const first = payload.data?.[0] ?? payload.images?.[0] ?? payload.output?.[0]
  if (!first) throw new Error('接口没有返回图片，请检查模型是否支持图像生成。')

  if (typeof first === 'string') {
    if (first.startsWith('data:image/')) return first
    return fetchImageAsDataUrl(first, signal)
  }
  if (first.b64_json) {
    const base64 = first.b64_json.startsWith('data:image/')
      ? first.b64_json
      : `data:image/png;base64,${first.b64_json}`
    return base64
  }
  if (first.url) return fetchImageAsDataUrl(first.url, signal)
  throw new Error('接口返回格式无法识别，请换一个模型试试。')
}

export async function generateAIImage(
  prompt: string,
  style: string,
  config: AIConfig,
): Promise<{ dataUrl: string; provider: string }> {
  const finalPrompt = buildAIPrompt(prompt, style)
  const { signal, clear } = timeoutSignal(180_000)
  try {
    if (config.mode === 'free') {
      return { dataUrl: await generateFree(finalPrompt, signal), provider: 'Pollinations · FLUX' }
    }
    return {
      dataUrl: await generateCustom(finalPrompt, config, signal),
      provider: config.model || '自定义模型',
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('AI 生成超时了，请重试或换一个提供商。')
    }
    if (error instanceof TypeError) {
      throw new Error(
        '请求被浏览器拦截了（常见于跨域限制或网络不可达）。可以尝试国内服务商，或下载 AI 图片后手动上传。',
      )
    }
    throw error
  } finally {
    clear()
  }
}

export const AI_PROMPT_IDEAS = [
  '一只戴草莓帽的橘猫，正面坐姿',
  '蓝色小鲸鱼，圆滚滚，吐着泡泡',
  '复古蘑菇森林里的小木屋',
  '奶茶和可颂的下午茶组合',
  '抱着爱心的棕色小熊',
  '夏日柠檬汽水，切片柠檬和冰块',
  '一只打伞的青蛙，雨天',
  '粉色樱花枝头的小鸟',
]
