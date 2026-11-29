import { useEffect, useState } from 'react'
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react'
import {
  AI_PRESETS,
  DEFAULT_AI_CONFIG,
  type AIConfig,
} from '../lib/ai'
import { Modal } from './Modal'

interface AISettingsModalProps {
  open: boolean
  config: AIConfig
  onSave: (config: AIConfig) => void
  onClose: () => void
}

export function AISettingsModal({ open, config, onSave, onClose }: AISettingsModalProps) {
  const [draft, setDraft] = useState<AIConfig>(config)
  const [showKey, setShowKey] = useState(false)

  useEffect(() => {
    if (open) {
      setDraft(config)
      setShowKey(false)
    }
  }, [config, open])

  const activePreset = AI_PRESETS.find(
    (preset) => preset.baseUrl && draft.baseUrl.startsWith(preset.baseUrl),
  )

  const canSave = draft.mode === 'free' || (draft.baseUrl.trim() !== '' && draft.model.trim() !== '')

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="AI 生成设置"
      subtitle="选一个你顺手的图像模型。配置只保存在本机浏览器。"
      size="large"
      footer={
        <div className="modal-actions">
          <button className="button button--ghost" onClick={onClose}>取消</button>
          <button className="button button--ink" disabled={!canSave} onClick={() => onSave(draft)}>
            <Check size={16} />
            保存设置
          </button>
        </div>
      }
    >
      <div className="segmented ai-mode-tabs" role="tablist" aria-label="AI 模式">
        <button
          role="tab"
          aria-selected={draft.mode === 'free'}
          className={draft.mode === 'free' ? 'is-active' : ''}
          onClick={() => setDraft({ ...draft, mode: 'free' })}
        >
          <Zap size={15} />
          免费体验
        </button>
        <button
          role="tab"
          aria-selected={draft.mode === 'custom'}
          className={draft.mode === 'custom' ? 'is-active' : ''}
          onClick={() => setDraft({ ...draft, mode: 'custom' })}
        >
          <KeyRound size={15} />
          接入自己的 API
        </button>
      </div>

      {draft.mode === 'free' ? (
        <div className="free-ai-card">
          <div className="free-ai-card__icon"><Sparkles size={24} /></div>
          <div>
            <h3>Pollinations · FLUX <span className="mini-pill">免 Key</span></h3>
            <p>
              开箱即用，适合先试试效果。公共接口每个 IP 约 45 秒只能生成一张，
              高峰时还会排队；需要连续创作建议换成自己的 API。
            </p>
            <div className="free-ai-card__notes">
              <span>· 无需注册</span>
              <span>· 768px 输出</span>
              <span>· 约 10–40 秒</span>
              <span>· 图片仅用于本次转换</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="custom-ai-form">
          <div className="provider-grid">
            {AI_PRESETS.map((preset) => (
              <button
                key={preset.id}
                className={`provider-card${activePreset?.id === preset.id ? ' is-active' : ''}`}
                onClick={() =>
                  setDraft({
                    ...draft,
                    baseUrl: preset.baseUrl,
                    model: preset.model,
                  })
                }
              >
                <span className="provider-card__top">
                  <strong>{preset.label}</strong>
                  {preset.badge && <em>{preset.badge}</em>}
                </span>
                <span>{preset.description}</span>
              </button>
            ))}
          </div>

          <label className="field">
            <span>API 地址</span>
            <input
              value={draft.baseUrl}
              onChange={(event) => setDraft({ ...draft, baseUrl: event.target.value })}
              placeholder="https://api.example.com/v1"
              spellCheck={false}
            />
            <small>会请求：地址 + /images/generations</small>
          </label>

          <label className="field">
            <span>模型名称</span>
            <input
              value={draft.model}
              onChange={(event) => setDraft({ ...draft, model: event.target.value })}
              placeholder="gpt-image-1 / cogview-3-flash"
              spellCheck={false}
            />
          </label>

          <label className="field">
            <span>API Key</span>
            <div className="input-with-action">
              <input
                type={showKey ? 'text' : 'password'}
                value={draft.apiKey}
                onChange={(event) => setDraft({ ...draft, apiKey: event.target.value })}
                placeholder="sk-..."
                spellCheck={false}
                autoComplete="off"
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setShowKey((value) => !value)}
                aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
              >
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <div className="security-note">
            <ShieldAlert size={18} />
            <p>
              Key 只保存在本机 localStorage，并直接由浏览器请求服务商。没有后端代管，
              请不要在公共电脑上保存长期有效的 Key。
            </p>
          </div>
          <p className="form-hint">
            如果服务商不允许浏览器跨域请求，生成会失败。此时可换用支持 CORS 的服务，
            或先用别的工具生成图片，再回到「上传图片」。
          </p>
        </div>
      )}

      <button
        className="text-button settings-reset"
        onClick={() => setDraft({ ...DEFAULT_AI_CONFIG, mode: draft.mode, apiKey: draft.apiKey })}
      >
        恢复默认地址和模型
      </button>
    </Modal>
  )
}
