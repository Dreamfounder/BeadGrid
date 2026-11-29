import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

export interface ToastMessage {
  id: number
  message: string
  tone?: 'success' | 'error' | 'info'
}

export function Toast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(onDismiss, 4200)
    return () => window.clearTimeout(timer)
  }, [onDismiss, toast])

  if (!toast) return null
  const Icon = toast.tone === 'error' ? AlertCircle : toast.tone === 'success' ? CheckCircle2 : Info

  return createPortal(
    <div className={`toast toast--${toast.tone ?? 'info'}`} role="status">
      <Icon size={18} />
      <span>{toast.message}</span>
      <button onClick={onDismiss} aria-label="关闭提示">
        <X size={15} />
      </button>
    </div>,
    document.body,
  )
}
